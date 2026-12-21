"""Check the two archives and every handout against the current build inputs."""
import json
import re
from pathlib import Path
from zipfile import ZipFile

from release import (DEMO, EXCLUDED_MEDIA, HANDOUTS, OUT, PITCHES, ROOT,
                     SOURCE, paths, require, sha256, verify_manifest)


def manifest(data):
    entries = {}
    for row in data.decode("utf-8").splitlines():
        checksum, name = row.split("  ", 1)
        require(re.fullmatch("[0-9a-f]{64}", checksum), "Invalid digest for " + name)
        require(name not in entries, "Duplicate path " + name)
        entries[name] = checksum
    return entries


def verify_page(data):
    require(not re.search(rb"<video\b|(?:href|src)=[^\s>]*\.(mp4|webm|mov)\b", data, re.I),
            "Unexpected media in an offline page")
    require(not re.search(rb"__[A-Z0-9_]{3,}__", data), "Unresolved build placeholder")
    require(b"Content-Security-Policy" in data, "No content policy")


def check_archive(name, inputs, folder):
    expected = {p.relative_to(folder).as_posix(): ROOT / p for p in paths(inputs)}
    prefix = name.removesuffix(".zip") + "/"
    with ZipFile(OUT / name) as archive:
        members = {prefix + n for n in [*expected, "SHA256SUMS"]}
        require(len(archive.infolist()) == len(members) and set(archive.namelist()) == members,
                "Unexpected ZIP members in " + name)
        checks = archive.read(prefix + "SHA256SUMS")
        hashes = manifest(checks)
        require(set(hashes) == set(expected), "Incomplete manifest for " + name)
        order = sorted(expected, key=lambda path: Path(path).parts)
        require(list(hashes) == order and b"\r" not in checks, "Non-portable manifest for " + name)
        if folder == "showcase":
            require(checks == (ROOT / folder / "SHA256SUMS").read_bytes(), "Stale demo manifest")
        for item, path in expected.items():
            content = archive.read(prefix + item)
            require(content == path.read_bytes(), "Stale " + item)
            require(sha256(content) == hashes[item], "Checksum mismatch for " + item)
            require(path.suffix.lower() not in EXCLUDED_MEDIA, "Unexpected format " + item)
            if folder == "showcase" and path.suffix == ".html":
                verify_page(content)
    print(name, len(expected), "inputs checked")


def main():
    source = "Beat-the-Ask-source.zip"
    demo = "Beat-the-Ask.zip"
    checks = manifest((OUT / "SHA256SUMS").read_bytes())
    names = {source, demo, "Beat-86.html", *PITCHES, *HANDOUTS}
    require(set(checks) == names, "Incomplete release. Run npm run release.")
    for name in names:
        file = OUT / name
        require(file.resolve() == file and file.is_file(), "Missing or linked handout " + name)
        require(sha256(file.read_bytes()) == checks[name], "Release digest mismatch for " + name)
    check_archive(source, SOURCE, ".")
    check_archive(demo, DEMO, "showcase")
    verify_manifest(ROOT / "showcase/record")
    for photo in (path for path in DEMO if path.startswith("showcase/gallery/")):
        require((ROOT / photo).read_bytes() == (ROOT / "design/shots" / Path(photo).name).read_bytes(),
                "Stale full-size screenshot " + photo)
    history = (ROOT / "assets/ownership.json").read_bytes()
    require((ROOT / "showcase/record/ownership.json").read_bytes() == history,
            "The transfer receipts in the kit and source differ")
    trail = json.loads(history)
    local = (ROOT / "showcase/record/Afterglow.html").read_bytes()
    match = re.search(rb'<script type="application/json" id="pressing">([^<]+)</script>', local)
    require(match, "Missing local listening copies")
    resale = json.loads(match[1])["resale"]
    require(resale["receipts"] == [*trail["edition"]["receipts"], trail["transfers"][-1]]
            and resale["links"]["latest"] == trail["transfers"][-1]["signature"],
            "Afterglow and the transferred edition differ")
    for name, relative in HANDOUTS.items():
        require((OUT / name).read_bytes() == (ROOT / relative).read_bytes(), "Stale " + name)
    player = (OUT / "Beat-86.html").read_bytes()
    verify_page(player)
    match = re.search(rb'<script type="application/json" id="pressing">([^<]+)</script>', player)
    require(match and json.loads(match[1])["edition"] == json.loads((OUT / "duet-verifikasi.json").read_bytes()),
            "Beat-86 and its signed rehearsal differ")
    live = (OUT / "Beat-the-Ask-Daybreak.html").read_bytes()
    verify_page(live)
    match = re.search(rb'<script type="application/json" id="pressing">([^<]+)</script>', live)
    require(match and json.loads(match[1])["edition"] == json.loads((ROOT / "assets/daybreak.json").read_bytes()),
            "Daybreak and its recorded price tape differ")
    public = (OUT / "Beat-the-Ask-Devnet.html").read_bytes()
    verify_page(public)
    proof = json.loads((OUT / "devnet-proof.json").read_bytes())
    require((ROOT / "showcase/record/devnet-proof.json").read_bytes() == (OUT / "devnet-proof.json").read_bytes(),
            "The kit and the standalone devnet proof differ")
    match = re.search(rb'<script type="application/json" id="pressing">([^<]+)</script>', public)
    require(match, "No devnet record included")
    history = (ROOT / "assets/devnet-ownership.json").read_bytes()
    require(history == (ROOT / "showcase/record/devnet-ownership.json").read_bytes(),
            "The public custody history in the kit and source differ")
    trail = json.loads(history)
    record = json.loads(match[1])["edition"]
    require(trail["edition"] == record and json.loads(match[1])["resale"] == trail["transfers"][-1],
            "The resale and devnet proof differ")
    require(record["source"]["cluster"] == proof["cluster"] == "devnet"
            and record["source"]["operator"] == proof["operator"]
            and record["receipts"] == [proof["recording"][key] for key in ("press", "sale", "pass")],
            "The public player and the signed proof differ")
    sale = proof["recording"]["sale"]["payload"]
    urls = [("https://explorer.solana.com/tx/" + row["signature"] + "?cluster=devnet").encode()
            for row in [sale["recordDelegation"], sale["settlement"]["observedBase"]]]
    for step in (trail["transfers"][1]["payload"]["transaction"],
                 trail["transfers"][-1]["payload"]["settlement"]["observedBase"]):
        urls.append(("https://explorer.solana.com/tx/" + step["signature"] + "?cluster=devnet").encode())
    for name in PITCHES:
        pdf = (OUT / name).read_bytes()
        require(pdf.startswith(b"%PDF-") and pdf.rstrip().endswith(b"%%EOF") and
                len(re.findall(rb"/Type\s*/Page\b", pdf)) == 1, "Expected a single page in " + name)
        require(all(url in pdf for url in urls), "Missing Explorer links in " + name)
    print(len(names), "release checksums verified, including both one-page pitches")


if __name__ == "__main__":
    main()

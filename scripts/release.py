"""Build allowlisted, key-free distribution archives from the repository root."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import stat
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "release"
SOURCE = [
    "README.md", "JUDGE.md", ".gitignore", ".dockerignore", ".prettierignore", ".prettierrc.json",
    "Dockerfile", "compose.yaml", "compose.demo.yaml", "package.json", "package-lock.json", "vercel.json",
    "assets/devnet-ownership.json", "assets/ownership.json", "assets/daybreak.json", "assets/confirmed-sale.json", "assets/duet-verifikasi.json", "assets/afterglow.json", "assets/late-note.json", "assets/recordings.json", "assets/demo-files.json", "assets/devnet-proof.json",
    "audio/*.js", "audio/instruments.json", "audio/CREDITS.txt", "audio/records/*.mp3", "audio/records/instruments.bin", "shared/*.js", "web/*.js", "web/*.css", "web/*.html",
    "web/QR-LICENSE.txt", "web/favicon.svg", "web/art/*.webp", "web/fonts/*.woff2", "web/fonts/*-OFL.txt",
    "program/Cargo.toml", "program/Cargo.lock", "program/id.txt", "program/beat_the_ask.so", "program/beat_the_ask_v3.so",
    "program/src/*.rs", "scripts/**/*.mjs", "scripts/release.py", "scripts/check-release.py", "server/**/*.mjs",
    "tools/localnet/package.json", "tools/localnet/package-lock.json", "tests/*.mjs", "tests/fixtures/rpc-clock.json",
    "docs/*.md", "design/source/*.py", "design/requirements.txt", "design/shots/*.webp",
    "showroom/index.html", "showroom/*.css", "showroom/*.js",
    "showcase/cover.webp",
]
DEMO = ["showcase/" + name for name in json.loads((ROOT / "assets/demo-files.json").read_bytes())]
NEVER = {"archive", "auditions", "target", "dist", ".git", ".local", "node_modules", "__pycache__"}
NO_COMPRESSION = {".woff2", ".webp", ".png"}
SENSITIVE = re.compile(rb"-----BEGIN [A-Z ]*PRIVATE KEY-----")
KEY_ARRAY = re.compile(rb"^\s*\[\s*(?:\d{1,3}\s*,\s*){63}\d{1,3}\s*\]\s*$")
FIXED = (2026, 12, 19, 0, 0, 0)
EXCLUDED_MEDIA = {".mp4", ".webm", ".mov", ".mkv", ".avi", ".m4v", ".vtt", ".srt"}
HANDOUTS = {
    "Beat-the-Ask-Arcade.html": "showcase/Arcade.html",
    "Beat-the-Ask-Daybreak.html": "showcase/record/Daybreak.html",
    "Beat-the-Ask-Devnet.html": "showcase/record/Afterglow-Devnet.html",
    "Beat-the-Ask-Afterglow.png": "showcase/record/Afterglow-Devnet-Card.png",
    "devnet-ownership.json": "assets/devnet-ownership.json",
    "devnet-proof.json": "assets/devnet-proof.json",
    "duet-verifikasi.json": "assets/duet-verifikasi.json",
    "VERIFIKASI.md": "docs/VERIFIKASI.md",
}
PITCHES = ["Beat-the-Ask-Pitch-" + lang + ".pdf" for lang in ("EN", "ID")]


def require(ok, message):
    if not ok:
        raise ValueError(message)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def paths(globs):
    unique = set()
    for pattern in globs:
        files = list(ROOT.glob(pattern))
        require(files, "Missing input " + pattern)
        for file in files:
            rel = file.relative_to(ROOT)
            require(file.is_file() and file.resolve() == file, "Refuse link or folder " + str(rel))
            require(rel.suffix.lower() not in EXCLUDED_MEDIA, "Unsupported media in " + str(rel))
            require(not NEVER.intersection(rel.parts), "Unexpected directory " + str(rel))
            require(all(k not in file.name.lower() for k in ("keypair", ".env", ".sqlite", ".pem", ".log", "audition")),
                    "Unexpected filename " + str(rel))
            unique.add(rel)
    # WindowsPath sorts names without regard to case. Keep the same
    # case-sensitive archive order on Windows and Linux.
    return sorted(unique, key=lambda path: path.parts)


def put(archive, name, blob):
    entry = ZipInfo(name, FIXED)
    entry.create_system = 3
    entry.external_attr = (stat.S_IFREG | 0o644) << 16
    method = ZIP_STORED if Path(name).suffix in NO_COMPRESSION else ZIP_DEFLATED
    archive.writestr(entry, blob, compress_type=method, compresslevel=6)


def package(demo=False):
    folder = "Beat-the-Ask" if demo else "Beat-the-Ask-source"
    files = paths(DEMO if demo else SOURCE)
    target = OUT / (folder + ".zip")
    temp = target.with_suffix(".building")
    manifest = []
    if demo:
        verify_manifest(ROOT / "showcase/record")
    else:
        sample = json.loads((ROOT / "assets/afterglow.json").read_bytes())
        require(sample["source"]["binary"] == sha256((ROOT / "program/beat_the_ask.so").read_bytes()),
                "The compiled SBF no longer matches the signed example.")
        proof = json.loads((ROOT / "assets/devnet-proof.json").read_bytes())
        require(proof["cluster"] == "devnet" and proof["recording"]["sale"]["payload"]["binarySha256"]
                == sha256((ROOT / "program/beat_the_ask_v3.so").read_bytes()),
                "The devnet binary differs from the recorded deployment.")
    try:
        with ZipFile(temp, "w") as archive:
            for rel in files:
                name = (rel.relative_to("showcase") if demo else rel).as_posix()
                raw = (ROOT / rel).read_bytes()
                require(raw and not SENSITIVE.search(raw) and not KEY_ARRAY.match(raw),
                        "Empty or private data in " + name)
                manifest.append(sha256(raw) + "  " + name + "\n")
                put(archive, folder + "/" + name, raw)
            checksums = "".join(manifest).encode("utf-8")
            put(archive, folder + "/SHA256SUMS", checksums)
        with ZipFile(temp) as archive:
            require(archive.testzip() is None, "Damaged ZIP")
            require(len(archive.namelist()) == len(files) + 1, "Unexpected archive entries")
        temp.replace(target)
        if demo:
            checks = ROOT / "showcase/SHA256SUMS"
            require(not checks.is_symlink(), "Unexpected manifest link")
            # Write the exact archived bytes, including LF on Windows.
            checks.write_bytes(checksums)
    finally:
        temp.unlink(missing_ok=True)
    print(target.name, len(files), "files", target.stat().st_size, "bytes")
    return target


def verify_manifest(folder):
    rows = (folder / "SHA256SUMS").read_text().splitlines()
    expected = {Path(file).name for file in DEMO if file.startswith("showcase/record/")}
    expected.remove("SHA256SUMS")
    require(len(rows) == len(expected), "Complete the record with npm run showcase")
    for row in rows:
        checksum, name = row.split("  ", 1)
        require(name in expected, "Unexpected or repeated recording " + name)
        expected.remove(name)
        require(sha256((folder / name).read_bytes()) == checksum, "Changed recording " + name)


def publish(path, data):
    require(path.resolve() == path, "Refuse output link " + str(path))
    temp = path.with_suffix(path.suffix + ".building")
    require(not temp.is_symlink(), "Refuse temporary link " + str(temp))
    try:
        temp.write_bytes(data)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source-only", action="store_true")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True)
    require(OUT.resolve() == OUT, "Release directory must be local")
    files = [package()]
    if not args.source_only:
        files.append(package(True))
        for name, relative in HANDOUTS.items():
            source, = paths([relative])
            publish(OUT / name, (ROOT / source).read_bytes())
        for name in [*HANDOUTS, "Beat-86.html", *PITCHES]:
            output = OUT / name
            if not output.exists() and name in PITCHES:
                continue
            require(output.is_file() and output.resolve() == output, "Missing handout " + name)
            files.append(output)
    summary = "".join(sha256(path.read_bytes()) + "  " + path.name + "\n" for path in files)
    publish(OUT / "SHA256SUMS", summary.encode())
    print(summary, end="")


if __name__ == "__main__":
    main()

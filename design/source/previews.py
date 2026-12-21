"""Derive the demo's embedded thumbnails from the full game captures."""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SHOTS = ROOT / "design/shots"
files = json.loads((ROOT / "assets/demo-files.json").read_text())
for name in files:
    if not name.startswith("gallery/"):
        continue
    path = SHOTS / Path(name).name
    with Image.open(path) as photo:
        assert photo.size == (1440, 900)
        small = photo.resize((480, 300), Image.Resampling.LANCZOS)
        small.save(path.with_name(path.stem + "-preview.webp"), quality=83, method=6)

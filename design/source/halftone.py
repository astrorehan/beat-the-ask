"""Render the alpha-only dot screen shared by all eight record players."""
from math import hypot
from pathlib import Path
from PIL import Image, ImageDraw

# The grain needs to stay circular even at the extremes of the fade.
# Oversample the printed dots, then keep one transparent plate at 2x.
root = Path(__file__).resolve().parents[2]
size = 1920, 1200
scale = 3
plate = Image.new("L", tuple(d * scale for d in size))
pen = ImageDraw.Draw(plate)
pitch = 19
for j in range(1, size[1] // pitch + 1):
    for i in range(1, size[0] // pitch + 1):
        x, y = i * pitch, j * pitch
        u, v = x / size[0] - 0.5, y / size[1] - 0.5
        # A rising elliptical field. Fall off in both ink density and dot size.
        radius = hypot(2.08 * u, 2.44 * (v + 0.38 * u))
        strength = max(0, min(1, (1 - radius) * 1.6))
        if strength < 0.035:
            continue
        r = scale * (0.4 + 6.9 * strength**0.85)
        px, py = x * scale, y * scale
        pen.ellipse((px-r, py-r, px+r, py+r), fill=round(255 * strength**0.65))
alpha = plate.resize(size, Image.Resampling.LANCZOS)
out = Image.new("RGBA", size, "white")
out.putalpha(alpha)
out.save(root / "web/art/halftone.webp", lossless=True, method=6)

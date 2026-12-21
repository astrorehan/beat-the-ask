"""Double-shot keycaps for the four lanes. Render legends in HTML above them.

Each key has a round-over, a shallow cylindrical well, and a wider skirt.
The two proportions share a profile and use the same pair of softboxes.
"""

import os
import sys
from math import cos, pi, sin
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image
from product import box, camera, color, develop, env, finish, frame, scene, solid, strip

SWATCHES = ["21c2ff", "b379ff", "42eb94", "ff773d"]
LACQUERS = ["047ec0", "7039bb", "139553", "ce4d16"]


def perimeter(w, d, radius, steps=13):
    """Connect each pair of corners with a subdivided edge for a smooth cup."""
    verts = []
    for i, (dx, dy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for j in range(steps + 1):
            a = pi / 2 * (i + j / steps)
            verts.append(
                (
                    (w / 2 - radius) * dx + radius * cos(a),
                    (d / 2 - radius) * dy + radius * sin(a),
                )
            )
        x, y = verts[-1]
        for j in range(1, 21):
            t = j / 21
            verts.append((x * (1 - 2 * t), y) if i % 2 == 0 else (x, y * (1 - 2 * t)))
    return verts


def dome(w, d, mat):
    profiles = [
        (0, 0.123, 0.157),
        (0.002, 0.181, 0.162),
        (0.016, 0.255, 0.19),
        (0.036, 0.309, 0.207),
        (0.061, 0.36, 0.201),
        (0.080, 0.389, 0.195),
        (0.102, 0.408, 0.187),
        (0.125, 0.416, 0.177),
        (0.144, 0.417, 0.168),
        (0.169, 0.416, 0.153),
        (0.207, 0.414, 0.16),
        (0.260, 0.412, 0.145),
        (0.322, 0.412, 0.138),
        (0.380, 0.412, 0.13),
        (0.437, 0.412, 0.105),
        (0.482, 0.412, 0.083),
        (0.514, 0.412, 0.072),
    ]
    points = []
    faces = []
    for layer, (shrink, z, r) in enumerate(profiles):
        loop = perimeter(
            w - 2 * shrink, d - 2 * shrink, min(r, (d / 2 - shrink) * 0.85)
        )
        n = len(loop)
        for i, (x, y) in enumerate(loop):
            dip = 0.043 * (1 - (2 * x / w) ** 2) + 0.008 * (1 - (2 * y / d) ** 2)
            points.append((x, y, z - min(1, max(0, (z - 0.24) / (0.405 - 0.24))) * dip))
            if layer:
                q = (layer - 1) * n
                j = (i + 1) % n
                faces.append((q + i, q + j, q + j + n, q + i + n))
    faces.append(tuple(range(n - 1, -1, -1)))
    # Connect the long, straight edges with quads across the shallow cup.
    # Cap the two small curved ends separately to avoid a diagonal crease.
    top = len(points) - n
    arc = 13
    straight = 21
    k = arc + straight
    for i in range(straight):
        j = top + arc + i
        m = top + 3 * k - i
        faces.append((j, j + 1, m - 1, m))
    faces.append(tuple(top + i for i in range(k, 2 * k + arc + 1)))
    faces.append(tuple(top + i % n for i in range(3 * k, 4 * k + arc + 1)))
    return solid("Dished top", points, faces, (0, 0, 0), mat, smooth=True)


def build(w, d, ink, lower):
    cap = finish("Resin", ink, 0.075, 0.18, 0.58, 0.066)
    coat = finish("Backlit skirt", lower, 0.11, 0.235, 0.33, 0.035)
    lip = finish("Lip", ink, 0.14, 0.23, 0.35)
    box(
        "Lower moulding",
        (0, 0, 0.051),
        (w + 0.036, d + 0.036, 0.13),
        coat,
        0.174,
        0.042,
    )
    box("Light pipe", (0, 0, 0.111), (w + 0.014, d + 0.014, 0.043), lip, 0.171, 0.015)
    dome(w, d, cap)
    return [cap, coat, lip]


def paint(materials, i):
    for j, m in enumerate(materials):
        bs = m.node_tree.nodes.get("Principled BSDF")
        raw = LACQUERS[i] if j == 1 else SWATCHES[i]
        bs.inputs["Base Color"].default_value = (*color(raw), 1)


def lighting():
    scene.view_settings.view_transform = os.getenv("TRANSFORM", "Khronos PBR Neutral")
    scene.view_settings.look = "None"
    env.inputs["Color"].default_value = (0.43, 0.46, 0.58, 1)
    env.inputs["Strength"].default_value = 0.47
    scene.view_settings.exposure = float(os.getenv("EV", "-0.28"))
    strip("Top", (-2.9, 1.4, 5.1), 138, 3.7, 2.06, "fffefa", roll=6)
    strip("Upper sweep", (0, 3.1, 3.92), 186, 4.13, 0.25, "fffdfc", roll=-4)
    strip("Edge", (-4.16, -0.48, 2.83), 96, 0.76, 2.48, "fffcf3", roll=7)
    strip("Right", (4.66, 1.03, 1.1), 127, 1.72, 0.61, "d1e2ff")
    strip("Ceiling", (-1.8, 3.52, 5.3), 194, 1.97, 0.46, "fffdf8", roll=28)
    strip("Ceiling frame", (-1.3, 3.13, 4.58), 36, 0.99, 0.124, "fffdf8", roll=28)
    strip("Right edge", (1.76, -0.278, 2.24), 43, 0.28, 1.56, "fffefe", roll=27)
    strip("Front", (1.85, -4.9, 3.6), 117, 4.2, 1.46, "f1faff", roll=-33)
    strip("Line", (2.7, -3.91, 0.5), 31, 4.43, 0.164, "ffd9b8", roll=-21)
    strip("Edge bounce", (-2, -2.15, 0.4), 24, 1.37, 0.14, "def0ff", roll=30)


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "wide"
    tile = mode == "square"
    width = 1.70 if tile else 2.68
    depth = 1.49 if tile else 1.363
    px = 244 if tile else 356
    camera(width + 0.134, 0, 57 if tile else 53, (0, 0, 0.196))
    lighting()
    mats = build(width, depth, SWATCHES[0], LACQUERS[0])
    scene.render.use_persistent_data = True
    with TemporaryDirectory() as folder:
        imgs = []
        for i in range(4):
            paint(mats, i)
            image = frame(
                Path(folder) / "key.png",
                px,
                round(px * (1.84 if tile else 1.69) / (width + 0.134)),
            )
            imgs.append(image)
        x, y, x1, y1 = imgs[0].getbbox()
        assert min(x, y, px - x1, imgs[0].height - y1) > 0, (x, y, x1, y1)
        w, h = x1 - x, y1 - y
        result = Image.new("RGBA", (w * 4, h))
        for i, key in enumerate(imgs):
            result.paste(key.crop((x, y, x1, y1)), (i * w, 0))
        develop("pads-" + mode, result, 96)
        print("Four caps", w, h)

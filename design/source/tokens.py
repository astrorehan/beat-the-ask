"""Mint and photograph the waveform credit for Beat the Ask.

The small atlas is exactly 36 poses at 10° increments. A strip is kept
under the 4096 px texture limit and has a still first frame for reduced
motion. Use 'python tokens.py still' for a single inexpensive proof.
"""

import os
import sys
from math import cos, pi, radians, sin
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from mathutils import Matrix
from PIL import Image
from product import (
    box,
    camera,
    develop,
    drum,
    env,
    finish,
    frame,
    objects,
    ring,
    scene,
    strip,
)


def mint(silver=False, blank=False):
    white = finish("Edge", "f2f2f2" if silver else "ffc847", 1, 0.18, 0.18)
    stamp = finish("Screen", "e5e6e8" if silver else "f9ae27", 0.91, 0.285, 0.087, 0.14)
    alloy = finish("Copper", "7b7e88" if silver else "ab5405", 0.91, 0.245, 0.1)
    black = finish("Cloisonné", "161821" if silver else "2d1504", 0.51, 0.39, 0.065)
    disk = finish(
        "Spun metal", "25262a" if silver else "e48812", 0.87, 0.307, 0.13, 0.19
    )
    drum("Billet", (0, 0, 0), 0.973, 0.239, alloy, 0.019, 120)
    for i in range(96):
        a = 2 * pi * i / 96
        rib = box(
            "Reed",
            (0.979 * cos(a), 0.979 * sin(a), 0),
            (0.04, 0.036, 0.179),
            white,
            0.012,
            0.009,
            3,
        )
        rib.rotation_euler.z = a
    for s in [-1, 1]:
        drum("Skirt", (0, 0, s * 0.113), 1, 0.067, white, 0.019, 170)
        drum("Flange", (0, 0, s * 0.137), 0.972, 0.043, alloy, 0.009, 160)
        ring("First burnish", (0, 0, s * 0.157), 0.943, 0.036, white, 164)
        drum("Face", (0, 0, s * 0.153), 0.867, 0.04, disk, 0.018, 160)
        ring("Second burnish", (0, 0, s * 0.172), 0.834, 0.016, white, 148)
        ring("Relief", (0, 0, s * 0.171), 0.785, 0.014, alloy, 148)
        for k in range(36):
            a = pi * k / 18
            dot = box(
                "Mark",
                (0.888 * cos(a), 0.888 * sin(a), s * 0.164),
                (0.052, 0.03, 0.02),
                white,
                0.012,
                0.005,
            )
            dot.rotation_euler.z = a
        if blank:
            continue
        drum("Field", (0, 0, s * 0.174), 0.77, 0.022, stamp, 0.009, 160)
        for i in range(5):
            x = (i - 2) * 0.246
            h = 1.213 - 0.41 * abs(i - 2)
            angle = radians(-22 * s)
            for w, d, z, thick, mat in [
                (0.224, h + 0.066, 0.189, 0.043, white),
                (0.171, h, 0.216, 0.062, black),
            ]:
                mark = box(
                    "Stamped waveform",
                    (x * cos(angle), x * sin(angle), s * z),
                    (w, d, thick),
                    mat,
                    w * 0.496,
                    0.019,
                )
                mark.rotation_euler.z = angle
    bpy.context.view_layer.update()
    return [(obj, obj.matrix_world.copy()) for obj in objects if obj.type == "MESH"]


def light():
    env.inputs["Color"].default_value = (0.39, 0.37, 0.34, 1)
    env.inputs["Strength"].default_value = 0.68
    scene.view_settings.look = "AgX - Very High Contrast"
    scene.view_settings.exposure = float(os.getenv("EV", "-0.55"))
    strip("Top left", (-2.15, 3.1, 3.8), 260, 3.0, 2.67, "fff6e3")
    strip("Rim", (3.6, 0.8, 1.36), 240, 1.17, 3.5, "ffffff")
    strip("Thin left", (-4.3, -0.36, 0.88), 270, 0.78, 3.4, "e2e6ff")
    strip("Bounce", (0, -3.6, 2.36), 125, 2.75, 1.46, "ffd49a")
    strip("Backlight", (-1, 3, -2), 265, 3.6, 0.65, "fffaf1")
    strip("Softbox", (0.85, 1.21, 4.11), 84, 0.72, 4.56, "ffffff", roll=26)
    camera(2.141, 0, 81)


def photograph(model, angle, path, size):
    spin = Matrix.Rotation(radians(angle), 4, "Y")
    tilt = Matrix.Rotation(radians(8), 4, "Z")
    for mesh, start in model:
        mesh.matrix_world = tilt @ spin @ start
    return frame(path, size, size)


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "strip"
    objects_to_spin = mint(mode in ("silver", "bezel"), mode == "bezel")
    light()
    scene.render.use_persistent_data = True
    with TemporaryDirectory() as folder:
        target = Path(folder) / "token.png"
        if mode == "strip":
            n = 36
            px = 112
            out = Image.new("RGBA", (px * n, px))
            for i in range(n):
                view = photograph(objects_to_spin, -22 + i * 10, target, px)
                out.paste(view, (px * i, 0))
            develop("credit-spin", out, 93)
        elif mode == "test":
            poses = [-22, 0, 32, 54, 87, 132, 180, 212]
            side = 156
            out = Image.new("RGBA", (4 * side, side * 2))
            for i, a in enumerate(poses):
                out.paste(
                    photograph(objects_to_spin, a, target, side),
                    ((i % 4) * side, (i // 4) * side),
                )
            develop("token-test", out, 94)
        else:
            theta = {"silver": -13, "bezel": -4, "still": -17}.get(mode, -22)
            develop(
                "credit-" + mode, photograph(objects_to_spin, theta, target, 280), 94
            )

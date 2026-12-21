"""Original enamel hardware for the result seal and the race leader."""

import os
import sys
from math import cos, pi, radians, sin
from pathlib import Path
from tempfile import TemporaryDirectory

from product import (
    box,
    bpy,
    camera,
    develop,
    drum,
    env,
    extrude,
    finish,
    frame,
    pipe,
    ring,
    scene,
    solid,
    strip,
)

material = finish("Rolled brass", "ffc65e", 0.961, 0.211, 0.17, 0.08)
gold = finish("Polished gold", "ffcc63", 0.977, 0.154, 0.32)
bright = finish("Highlights", "ffe99c", 0.97, 0.137, 0.3)
bronze = finish("Oxidized gold", "91461c", 0.94, 0.242, 0.16)
black = finish("Carbon enamel", "14141b", 0.39, 0.342, 0.095, 0.144)
dark = finish("Moulding", "090910", 0.37, 0.266, 0.17)
gloss = finish("Glossy inlay", "22242b", 0.54, 0.23, 0.38)
jewel = finish("Sapphire", "0c58ff", 0.36, 0.19, 0.55)
jewel_edge = finish("Pavé", "205fce", 0.52, 0.106, 0.3)


def star(x, y, z, r, mat, rays=5, offset=0):
    def pt(i):
        a = pi / 2 + offset + pi * i / rays
        rr = r * (0.495 if i % 2 else 1)
        return rr * cos(a), rr * sin(a)

    return extrude(
        "Star", [pt(i) for i in range(rays * 2)], 0.04, (x, y, z), mat, 0.008, 4, True
    )


def rosette():
    drum("Lower die", (0, 0, 0), 0.992, 0.16, bronze, 0.017, 200)
    for i in range(92):
        a = pi * i / 46
        band = box(
            "Milled casing",
            (0.993 * cos(a), 0.993 * sin(a), 0.005),
            (0.033, 0.04, 0.104),
            material,
            0.008,
            0.006,
        )
        band.rotation_euler.z = a
    for z, h, r, mat in [
        (-0.078, 0.06, 1.01, gold),
        (0.071, 0.047, 1.014, bright),
        (0.095, 0.036, 0.991, bronze),
        (0.117, 0.036, 0.956, material),
        (0.135, 0.032, 0.915, black),
        (0.152, 0.015, 0.85, gold),
        (0.159, 0.026, 0.813, bronze),
        (0.168, 0.021, 0.791, gloss),
        (0.176, 0.024, 0.763, black),
        (0.195, 0.009, 0.657, dark),
    ]:
        drum("Seal", (0, 0, z), r, h, mat, 0.015, 216)
    ring("Shank", (0, 0, 0.138), 0.964, 0.026, gold, 194, 10)
    ring("Cut rim", (0, 0, 0.145), 0.937, 0.009, bright, 194)
    ring("Cut rim", (0, 0, 0.175), 0.796, 0.012, bright, 194)
    for i in range(80):
        a = pi * i / 40
        stud = box(
            "Index",
            (0.884 * cos(a), 0.884 * sin(a), 0.156),
            (0.055 if i % 5 else 0.079, 0.016, 0.013),
            material if i % 5 else bright,
            0.007,
            0.003,
        )
        stud.rotation_euler.z = a
    for x, y, r in [(0, 0.556, 0.142), (0.274, 0.474, 0.091), (-0.274, 0.474, 0.091)]:
        star(x, y, 0.207, r, gold, 5, -x * 0.77)
    # Curved, overlapping gold laurel leaves flare up on both sides.
    for hand in [-1, 1]:
        stem = []
        for j in range(14):
            a = radians(14 + 10 * j)
            x = 0.698 * sin(a) * hand
            y = -0.698 * cos(a)
            stem.append((x, y, 0.201))
        pipe("Laurel", stem, 0.009, material)
        for j in range(9):
            a = radians(34 + j * 12.35)
            for side in [-1, 1]:
                r = 0.687 + side * 0.038
                x = r * hand * sin(a)
                y = -r * cos(a)
                length = 0.079 if j < 6 else 0.07
                pts = [
                    (0, -length),
                    (0.023, -length * 0.31),
                    (0.021, length * 0.23),
                    (0, length),
                    (-0.021, length * 0.23),
                    (-0.023, -length * 0.31),
                ]
                leaf = extrude(
                    "Leaf",
                    pts,
                    0.024,
                    (x, y, 0.21),
                    gold if side > 0 else material,
                    0.009,
                    4,
                    True,
                )
                leaf.rotation_euler.z = hand * (a - pi / 2 - side * 0.473)
    for i in range(5):
        x = 0.046 * (i - 2)
        y = -(0.58 - 0.075 * abs(x))
        tick = box(
            "Mark",
            (x, y, 0.227),
            (0.03, 0.16 - 0.05 * abs(2 - i), 0.033),
            bright,
            0.014,
            0.007,
        )
        tick.rotation_euler.z = radians(18)
    camera(2.125, -9, 79, (0, 0, 0.05))


def crown():
    # The four forward tines and three on the far rim form a single solid.
    n = 192
    points = []
    faces = []
    for i in range(n):
        t = 2 * pi * i / n
        height = 0.25 + 0.23 * (1 + cos(6 * t))
        radius = 0.79 + 0.11 * height
        poly = [
            (0.644, -0.28),
            (0.729, -0.28),
            (radius, height),
            (radius - 0.092, height - 0.027),
            (0.644, -0.172),
        ]
        for j, (r, h) in enumerate(poly):
            points.append((r * cos(t), r * sin(t), h))
            u = i * 5
            v = ((i + 1) % n) * 5
            k = (j + 1) % 5
            faces.append((u + j, v + j, v + k, u + k))
    solid("Circlet", points, faces, (0, 0, 0), material, 0.027, 4, True)
    for z, r, w, mat in [
        (-0.313, 0.728, 0.062, gold),
        (-0.182, 0.745, 0.022, bronze),
        (-0.139, 0.747, 0.021, bright),
        (-0.059, 0.76, 0.028, gold),
    ]:
        ring("Braid", (0, 0, z), r, w, mat, 168, 12)
    for i in range(6):
        a = 2 * pi * i / 6
        bpy.ops.mesh.primitive_uv_sphere_add(
            radius=0.091,
            location=(0.847 * cos(a), 0.847 * sin(a), 0.71),
            segments=40,
            ring_count=18,
        )
        bpy.context.object.data.materials.append(bright)
    for i in range(6):
        a = 2 * pi * i / 6
        for r, sc, mat in [(0.767, 0.154, bright), (0.811, 0.123, jewel)]:
            pos = (r * cos(a), r * sin(a), 0.25)
            obj = box("Gem", pos, (sc * 1.32, sc * 1.64, 0.105), mat, 0.03, 0.018)
            from mathutils import Matrix

            obj.rotation_euler = (
                Matrix.Rotation(a + pi / 2, 4, "Z")
                @ Matrix.Rotation(radians(83), 4, "X")
                @ Matrix.Rotation(pi / 4, 4, "Z")
            ).to_euler()
    camera(2.45, 25, 6, (0, 0, 0.22))


def illumination():
    env.inputs["Strength"].default_value = 0.6
    scene.view_settings.look = "AgX - Very High Contrast"
    scene.view_settings.exposure = float(os.getenv("EV", "-.76"))
    strip("Top left", (-3.42, 2.68, 3.8), 240, 2.2, 2.41, "fff6e3")
    strip("Rim", (3.6, 0.8, 1.36), 270, 1.37, 3.5, "ffffff")
    strip("Thin left", (-4.3, -0.36, 0.88), 270, 0.7, 3.4, "eff6ff")
    strip("Bounce", (0, -3.6, 2.36), 99, 2.75, 1.46, "ffd49a")
    strip("Backlight", (-1, 3, -2), 295, 3.6, 0.65, "fffaf1")
    strip("Softbox", (-1.18, 1.76, 3.86), 140, 0.97, 3.6, "ffffff", roll=33)
    strip("Phone", (-1.05, -3.16, 0.8), 52, 0.74, 3.66, "ffffff", roll=12)


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "rosette"
    n = int(os.getenv("SIDE", "400"))
    if mode == "crown":
        crown()
    else:
        rosette()
    illumination()
    with TemporaryDirectory() as folder:
        plate = frame(Path(folder) / "test.png", n, n)
        if mode == "crown":
            plate = plate.crop(plate.getbbox())
        develop(mode, plate, 94)

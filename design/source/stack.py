"""A small still life of credits next to the test balance.

Each coin has a distinct rotation and contact shadow. They all use the
same die as the single credit shown in the shop.
"""

import os
from math import radians
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from mathutils import Matrix
from product import camera, develop, env, frame, objects, scene, strip
from tokens import mint

scene.view_settings.look = "AgX - Very High Contrast"
scene.view_settings.exposure = float(os.getenv("EV", "-.42"))
env.inputs["Strength"].default_value = 0.57
camera(5.7, 8, 23, (0, 0, 0.955))
strip("Back", (-2.3, 2.96, 2.73), 245, 1.53, 4.78, "fff1ca", roll=18)
strip("Rim", (4.6, 0.53, 1.71), 186, 2.09, 3.38, "ffffff")
strip("Tall", (-4.21, -0.56, 1.2), 196, 0.91, 3.2, "ebeffc")
strip("Bounce", (-0.91, -3.4, 2.87), 104, 1.76, 2.32, "ffe8bc")
strip("Skylight", (-1.23, 1.34, 5.29), 163, 2.06, 3.17, "ffffff", roll=38)
strip("Phone", (1.49, -3.03, 0.89), 112, 0.5, 2.2, "ffffff", roll=8)
strip("Pin", (-0.2, -4.5, 3.92), 29, 0.38, 2.24, "fff9e9", roll=48)


def pose(template, x, y, z, orientation, spin, tilt=0, lean=0):
    mat = (
        Matrix.Translation((x, y, z))
        @ Matrix.Rotation(radians(orientation), 4, "Z")
        @ Matrix.Rotation(radians(tilt), 4, "X")
        @ Matrix.Rotation(radians(lean), 4, "Y")
        @ Matrix.Rotation(radians(spin), 4, "Z")
    )
    for original, base in template:
        obj = original.copy()
        objects.link(obj)
        obj.matrix_world = mat @ base


pieces = mint()
bpy.context.view_layer.update()
for center, count in [((0.916, 0.39), 5), ((-0.988, 0.56), 3)]:
    for i in range(count):
        offset = (0.056, -0.035, 0.077, 0.005, -0.019)[i]
        x, y = center
        pose(pieces, x + offset, y + offset * 0.6, 0.172 + 0.322 * i, 9 * i, -10)
pose(pieces, -0.327, -0.924, 0.963, -14, -7, 69, 4)
for obj, _ in pieces:
    bpy.data.objects.remove(obj, do_unlink=True)
with TemporaryDirectory() as folder:
    side = int(os.getenv("SIDE", "416"))
    view = frame(Path(folder) / "bank.png", side, round(side * 0.75))
    print("Stack", view.size, view.getbbox())
    develop("bank-roll", view.crop(view.getbbox()), 92)

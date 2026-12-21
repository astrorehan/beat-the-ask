"""Model the floating BTA record deck and its independently tracking pickup.

Render a full plate, an arm layer, or a proof with both components together.
The camera projection matches web/turntable.css. The chrome level fader
moves independently.
"""

import json
import os
import sys
from math import cos, pi, radians, sin
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
from product import (
    box,
    camera,
    develop,
    drum,
    env,
    extrude,
    finish,
    frame,
    objects,
    pipe,
    print_on,
    ring,
    scene,
    strip,
)

WIDTH = 7.6
RATIO = 1.4
ELEVATION = 49
YAW = 12
TARGET = (0, 0, -0.107)
GROOVE = (-0.68, 0.19, 0.285)
BEARING = (2.13, 1.26, 0.42)

ivory = finish("Warm porcelain", "e5e0d6", 0.17, 0.29, 0.32, 0.32)
warm = finish("Shell underside", "a59f95", 0.27, 0.36, 0.07, 0.13)
metal = finish("Lathed aluminium", "d7d5cd", 0.9, 0.29, 0.14, 0.07)
chrome = finish("Chrome edge", "f3f4f5", 1, 0.145, 0.22)
satin = finish("Bead blast", "9ea1a6", 0.88, 0.32, 0.18)
brass = finish("Rolled gold", "eda948", 0.93, 0.2, 0.31)
dark = finish("Bakelite", "23252c", 0.25, 0.31, 0.12, 0.13)
black = finish("Black zinc", "131418", 0.55, 0.25, 0.22)
rubber = finish("Shock mount", "131416", 0, 0.69, grain=0.13)
shadow = finish("Undercut", "070709", 0.08, 0.73)
ink = finish("Carbon print", "25272a", 0.1, 0.44)
white = finish("Off-white print", "fff8e8", 0.09, 0.39, strength=0.14)
window = finish("Smoked glass", "0b131b", 0.5, 0.18, 0.48)
blue = finish("Play key", "003cff", 0.1, 0.18, 0.55)
red = finish("Cartridge", "ff3515", 0.22, 0.28, 0.48)
diode = finish("Amber diode", "ff8610", 0.05, 0.25, 0.1, strength=2.7)
led = finish("Green diode", "77ffbc", 0.05, 0.25, 0.17, strength=3.5)


def pvc():
    """The radial tangent catches the studio lights in the record grooves."""
    material = finish("Pressed LP", "101115", 0.5, 0.30, 0.096)
    tree = material.node_tree
    bsdf = tree.nodes.get("Principled BSDF")
    tangent = tree.nodes.new("ShaderNodeTangent")
    tangent.direction_type = "RADIAL"
    tangent.axis = "Z"
    tree.links.new(tangent.outputs[0], bsdf.inputs["Tangent"])
    bsdf.inputs["Anisotropic"].default_value = 0.99
    tex = tree.nodes.new("ShaderNodeTexCoord")
    move = tree.nodes.new("ShaderNodeVectorMath")
    move.operation = "SUBTRACT"
    move.inputs[1].default_value = (0.5, 0.5, 0.5)
    tree.links.new(tex.outputs["Generated"], move.inputs[0])
    tone = tree.nodes.new("ShaderNodeTexWave")
    tone.wave_type = "RINGS"
    tone.rings_direction = "Z"
    tone.inputs["Scale"].default_value = 59
    tone.inputs["Distortion"].default_value = 0.02
    tree.links.new(move.outputs[0], tone.inputs["Vector"])
    bump = tree.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.1
    bump.inputs["Distance"].default_value = 0.0009
    tree.links.new(tone.outputs["Fac"], bump.inputs["Height"])
    tree.links.new(bump.outputs[0], bsdf.inputs["Normal"])
    return material


def screw(x, y, z=0.002, width=0.047):
    drum("Socket", (x, y, z), width * 1.09, 0.01, shadow, 0.003, 28)
    drum("Steel bolt", (x, y, z + 0.007), width, 0.014, satin, 0.004, 28)
    spin = x * 2 + y * 7
    for angle in (spin, spin + pi / 2):
        cut = box(
            "Phillips",
            (x, y, z + 0.014),
            (width * 1.24, width * 0.235, 0.003),
            ink,
            0.001,
            0,
        )
        cut.rotation_euler.z = angle


def plinth():
    for x in (-2.58, 2.58):
        for y in (-1.94, 1.94):
            for z, r, h, material in [
                (-0.6, 0.393, 0.16, rubber),
                (-0.675, 0.368, 0.09, metal),
                (-0.732, 0.354, 0.045, black),
                (-0.8, 0.325, 0.12, rubber),
            ]:
                drum("Isolator", (x, y, z), r, h, material, 0.019)
    box("Shock mounts", (0, 0, -0.518), (6.20, 4.61, 0.17), dark, 0.265, 0.075)
    box("Underplate", (0, 0, -0.425), (6.37, 4.78, 0.216), dark, 0.313, 0.068)
    box("Footline", (0, 0, -0.383), (6.395, 4.795, 0.059), chrome, 0.315, 0.028)
    box("Separation", (0, 0, -0.334), (6.33, 4.728, 0.061), rubber, 0.26, 0.013)
    box("Roll trim", (0, 0, -0.301), (6.402, 4.788, 0.039), satin, 0.28, 0.014)
    box("Damped aluminium", (0, 0, -0.152), (6.46, 4.86, 0.304), ivory, 0.322, 0.103, 7)
    for x in (-2.96, 2.96):
        for y in (-2.154, 2.154):
            screw(x, y)
    # Grille stamped into the near edge
    for i in range(28):
        x = -1.9 + i * 0.078
        slot = box(
            "Vent", (x, -2.4305, -0.156), (0.036, 0.005, 0.106), ink, 0.007, 0.001
        )
    for x in (-2.6, 2.70):
        slot = drum("Recess", (x, -2.431, -0.153), 0.074, 0.012, black, 0.005, 32)
        slot.rotation_euler.x = pi / 2
        ring(
            "Jack socket", (x, -2.44, -0.153), 0.056, 0.009, brass, 48
        ).rotation_euler.x = pi / 2
    print_on(
        "B T A    /    0 1", (1.568, -2.433, -0.157), 0.125, ink
    ).rotation_euler.x = pi / 2


def platter():
    x, y, surface = GROOVE

    def circle(r, h, z, mat, edge=0.008):
        return drum("Platter", (x, y, z), r, h, mat, edge, 224)

    # Cast platter, silver edge and a ring of milled strobe markers.
    circle(2.165, 0.029, 0.015, dark)
    circle(2.14, 0.041, 0.038, satin)
    circle(2.117, 0.04, 0.064, shadow)
    circle(2.073, 0.081, 0.102, chrome)
    circle(2.064, 0.076, 0.126, black)
    circle(2.063, 0.018, 0.17, chrome)
    circle(2.041, 0.057, 0.2, metal)
    circle(2.028, 0.036, 0.224, black)
    circle(2.018, 0.021, 0.244, chrome)
    for count, h, radius, depth in [
        (132, 0.128, 2.063, 0.055),
        (164, 0.218, 2.028, 0.034),
    ]:
        for i in range(count):
            theta = 2 * pi * i / count
            r = 0.012 if depth < 0.05 else 0.022 if i % 4 else 0.028
            obj = drum(
                "Strobe",
                (x + radius * cos(theta), y + radius * sin(theta), h),
                r,
                0.012,
                metal if depth > 0.05 else chrome,
                0,
                10,
            )
            obj.rotation_euler = (pi / 2, 0, theta + pi / 2)
    circle(1.986, 0.021, 0.26, rubber)
    circle(1.961, 0.027, surface - 0.0135, pvc(), 0.011)
    for i, r in enumerate(
        (
            1.949,
            1.93,
            1.854,
            1.686,
            1.662,
            1.421,
            1.408,
            1.227,
            1.015,
            0.948,
            0.877,
            0.769,
            0.724,
        )
    ):
        ring("Lead in", (x, y, surface), r, 0.004 if i > 1 else 0.008, black, 240, 5)
    circle(0.73, 0.011, surface + 0.003, dark)
    circle(0.715, 0.01, surface + 0.009, shadow)
    circle(0.071, 0.1, surface + 0.056, chrome)


def knob(x, y, size, title, f=0.3):
    for r, z, h, mat in [
        (1.19, 0.011, 0.018, shadow),
        (1.13, 0.032, 0.04, metal),
        (1, 0.079, 0.09, rubber),
        (0.965, 0.16, 0.155, satin),
        (0.978, 0.231, 0.025, chrome),
        (0.919, 0.246, 0.019, metal),
    ]:
        drum("Level", (x, y, z), r * size, h, mat, min(0.012, h / 3), 72)
    for i in range(40):
        a = pi * i / 20
        tick = box(
            "Knurl",
            (x + size * 0.966 * cos(a), y + size * 0.966 * sin(a), 0.166),
            (0.013, 0.012, 0.102),
            dark,
            0.002,
            0,
        )
        tick.rotation_euler.z = a
    for i in range(15):
        a = radians(216 - i * 18)
        tick = box(
            "Index",
            (x + size * 1.41 * cos(a), y + size * 1.41 * sin(a), 0.002),
            (0.051 if i % 7 else 0.082, 0.016, 0.003),
            ink,
            0.002,
            0,
        )
        tick.rotation_euler.z = a
    a = radians(216 - f * 252)
    tick = box(
        "Needle",
        (x + size * 0.654 * cos(a), y + size * 0.654 * sin(a), 0.258),
        (size * 0.485, 0.032, 0.006),
        ink,
        0.008,
        0.002,
    )
    tick.rotation_euler.z = a
    if title:
        print_on(title, (x, y - size * 1.6 - 0.026, 0.002), 0.096, ink, tracking=1.13)


def panel():
    x = 2.77
    # Level control. The slider handle moves over this channel in the app.
    box("Channel", (x, 0.016, 0.009), (0.364, 2.363, 0.038), satin, 0.125, 0.015)
    box("Dark well", (x, 0.016, 0.022), (0.327, 2.332, 0.028), dark, 0.117, 0.009)
    box("Rail", (x, 0.016, 0.038), (0.082, 2.061, 0.023), shadow, 0.035, 0.006)
    for i in range(19):
        length = 0.119 if not i % 3 else 0.061
        box(
            "Calibration",
            (x - 0.225 - length / 2, 0.015 + (i - 9) * 0.106, 0.002),
            (length, 0.013, 0.003),
            ink,
            0.002,
            0,
        )
    for y, text in [(-0.939, "-"), (0.973, "+")]:
        print_on(text, (x - 0.421, y, 0.003), 0.093, ink)
    print_on("VOL", (x, -1.25, 0.003), 0.112, ink)
    knob(2.517, -1.842, 0.27, "MUTE", 0.63)
    knob(-2.649, -1.624, 0.213, "", 0.72)
    print_on("STROBE", (-2.642, -2.002, 0.002), 0.106, ink, tracking=1.2)
    # Backlit display, recessed in a chrome bezel.
    for z, w, d, h, mat in [
        (0.013, 1.633, 0.424, 0.043, satin),
        (0.033, 1.602, 0.401, 0.037, black),
        (0.048, 1.544, 0.354, 0.022, window),
    ]:
        box("Frequency", (-0.601, -2.064, z), (w, d, h), mat, 0.073, 0.009)
    for y, material in [(-2.001, led), (-2.114, diode)]:
        for i in range(12):
            box(
                "VU segment",
                (-1.268 + 0.06 * i, y, 0.064),
                (0.036, 0.053, 0.003),
                material if i < (10 if y > -2.05 else 7) else dark,
                0.004,
                0,
            )
    print_on("120", (-0.307, -2.065, 0.065), 0.244, white, tracking=1.1)
    print_on("BPM", (-0.003, -2.076, 0.064), 0.067, white)
    # Coloured cue key and two transport keys
    for x, material, type_ in [
        (0.657, dark, "prev"),
        (1.076, dark, "next"),
        (1.709, blue, "play"),
    ]:
        y = -1.987
        w = 0.628 if type_ == "play" else 0.358
        box("Key bed", (x, y, 0.026), (w + 0.058, 0.521, 0.052), ink, 0.08, 0.021)
        box(
            "Key travel", (x, y, 0.064), (w + 0.036, 0.482, 0.059), shadow, 0.064, 0.022
        )
        box("Key", (x, y, 0.121), (w, 0.447, 0.133), material, 0.069, 0.044, 5)
        coords = [(-0.046, -0.085), (0.084, 0), (-0.046, 0.085)]
        rot = -1 if type_ == "prev" else 1
        extrude("Transport", coords, 0.003, (x, y, 0.188), white).rotation_euler.z = (
            pi if rot < 0 else 0
        )
        if type_ != "play":
            box(
                "Skip symbol",
                (x + rot * 0.099, y, 0.189),
                (0.023, 0.164, 0.003),
                white,
                0.002,
                0,
            )
    print_on("START", (1.728, -1.551, 0.002), 0.096, ink, tracking=1.19)
    for i in range(5):
        box(
            "Stamp",
            (-2.795 + i * 0.068, 1.872, 0.003),
            (0.046, 0.277 - abs(2 - i) * 0.095, 0.005),
            ink,
            0.022,
            0.002,
        ).rotation_euler.z = radians(21)
    print_on("BEAT THE ASK", (-2.703, 1.625, 0.003), 0.083, ink, tracking=1.13)
    # Small branding foil and safety grille by the turntable.
    for c in range(5):
        for k in range(7):
            drum(
                "Aperture",
                (1.652 + c * 0.093, -0.961 + k * 0.089, 0.002),
                0.024,
                0.006,
                ink,
                0,
                14,
            )
    for i in range(3):
        drum("Power", (1.178 + i * 0.164, 1.965, 0.014), 0.061, 0.033, black, 0.011, 28)
        drum(
            "Lamp",
            (1.178 + i * 0.164, 1.965, 0.032),
            0.042,
            0.016,
            diode if i == 0 else dark,
            0.006,
            28,
        )


def fader():
    x = 2.77
    for z, w, d, h, mat in [
        (0.079, 0.446, 0.308, 0.092, black),
        (0.157, 0.425, 0.278, 0.117, chrome),
        (0.203, 0.375, 0.253, 0.072, metal),
    ]:
        box("Fader", (x, 0.016, z), (w, d, h), mat, 0.045, 0.019)
    box("Fader mark", (x, 0.016, 0.241), (0.34, 0.036, 0.005), dark, 0.006, 0.002)


def bearing():
    x, y, _ = BEARING
    for r, z, h, mat in [
        (0.512, 0.029, 0.074, satin),
        (0.49, 0.085, 0.056, black),
        (0.463, 0.151, 0.13, dark),
        (0.456, 0.202, 0.029, chrome),
        (0.373, 0.242, 0.07, shadow),
        (0.344, 0.297, 0.078, metal),
        (0.333, 0.362, 0.065, black),
    ]:
        drum("Gimbal", (x, y, z), r, h, mat, 0.012)
    for i in range(67):
        t = 2 * pi * i / 67
        marker = box(
            "Spectrum",
            (x + 0.464 * cos(t), y + 0.464 * sin(t), 0.156),
            (0.012, 0.017, 0.067),
            satin,
            0.002,
            0,
        )
        marker.rotation_euler.z = t
    # Rest cradle
    box("Holder", (1.932, 0.082, 0.056), (0.384, 0.202, 0.127), black, 0.086, 0.036)
    box("Holder", (1.943, 0.082, 0.209), (0.188, 0.149, 0.26), metal, 0.061, 0.019)
    box("Lift", (1.936, 0.082, 0.333), (0.278, 0.176, 0.065), dark, 0.047, 0.019)


def pickup():
    x, y, z = BEARING

    def at(a, b, h):
        return (x + a, y + b, z + h)

    for r, h, offset, mat in [
        (0.318, 0.094, 0.0, satin),
        (0.305, 0.057, 0.052, chrome),
        (0.253, 0.185, 0.136, black),
        (0.219, 0.038, 0.207, metal),
        (0.177, 0.034, 0.235, dark),
        (0.097, 0.019, 0.251, chrome),
    ]:
        drum("Arm", at(0, 0, offset), r, h, mat, 0.013)
    screw(x, y, z + 0.268, 0.049)
    for r, h, b, mat in [
        (0.077, 0.575, 0.215, chrome),
        (0.181, 0.245, 0.489, metal),
        (0.183, 0.086, 0.347, dark),
        (0.18, 0.035, 0.586, black),
        (0.147, 0.072, 0.639, chrome),
        (0.094, 0.083, 0.693, black),
    ]:
        drum("Weight", at(0, b, 0.113), r, h, mat, 0.012).rotation_euler.x = pi / 2
    for i in range(5):
        drum(
            "Measure", at(0, 0.397 + 0.035 * i, 0.113), 0.182, 0.009, satin, 0
        ).rotation_euler.x = pi / 2
    for r, h, b, mat in [
        (0.112, 0.212, -0.308, dark),
        (0.124, 0.068, -0.409, brass),
        (0.082, 0.071, -0.48, black),
    ]:
        drum("Collar", at(0, b, 0.11), r, h, mat, 0.008).rotation_euler.x = pi / 2
    pipe(
        "Polished pickup",
        [
            at(*pos)
            for pos in [
                (0, -0.47, 0.108),
                (0, -0.857, 0.108),
                (0.148, -1.561, 0.104),
                (0.105, -1.892, 0.097),
                (-0.051, -2.157, 0.092),
                (-0.15, -2.29, 0.09),
            ]
        ],
        0.063,
        chrome,
    )
    pos = (-0.161, -2.309, 0.09)
    tilt = -radians(32)

    def pt(a, b, h):
        return at(
            pos[0] + a * cos(tilt) - b * sin(tilt),
            pos[1] + a * sin(tilt) + b * cos(tilt),
            pos[2] + h,
        )

    for r, h, b, mat in [
        (0.085, 0.229, 0.009, chrome),
        (0.086, 0.059, -0.015, black),
        (0.085, 0.03, -0.076, brass),
    ]:
        obj = drum("Socket", pt(0, b, 0), r, h, mat, 0.007)
        obj.rotation_euler = (pi / 2, 0, tilt)
    for w, d, h, a, b, k, mat in [
        (0.222, 0.472, 0.143, 0, -0.288, -0.007, black),
        (0.208, 0.261, 0.094, 0, -0.397, -0.074, red),
        (0.168, 0.116, 0.062, 0, -0.44, -0.112, brass),
        (0.161, 0.15, 0.037, 0.174, -0.29, 0.049, satin),
        (0.188, 0.042, 0.033, 0.28, -0.31, 0.132, chrome),
    ]:
        obj = box("Headshell", pt(a, b, k), (w, d, h), mat, 0.031, 0.011)
        obj.rotation_euler.z = tilt
    pipe(
        "Finger hook",
        [pt(0.187, -0.3, 0.042), pt(0.25, -0.306, 0.123), pt(0.34, -0.307, 0.131)],
        0.021,
        chrome,
    )
    pipe("Diamond", [pt(0, -0.431, -0.137), pt(0, -0.527, -0.223)], 0.015, metal, False)
    for i in range(3):
        obj = box(
            "Flute",
            pt(0.041 * (i - 1), -0.229, 0.065),
            (0.017, 0.202, 0.007),
            satin,
            0.008,
            0.002,
        )
        obj.rotation_euler.z = tilt
    obj = box("Nose", pt(0, -0.464, 0.011), (0.245, 0.125, 0.11), red, 0.026, 0.008)
    obj.rotation_euler.z = tilt
    for a in [-0.06, 0.06]:
        drum("Screw", pt(a, -0.369, 0.068), 0.019, 0.009, chrome, 0.002, 20)
    # Parked rotation matches the projected hinge in CSS.
    from mathutils import Matrix

    turn = Matrix.Rotation(-radians(24.2), 4, "Z")
    origin = Matrix.Translation(BEARING)
    matrix = origin @ turn @ origin.inverted()
    bpy.context.view_layer.update()
    for ob in [
        ob for ob in objects if ob.type in {"MESH", "CURVE"} and ob.get("part") is None
    ]:
        ob.matrix_world = matrix @ ob.matrix_world
        ob["part"] = "arm"


def illuminate():
    env.inputs["Strength"].default_value = 0.16
    strip("Key", (-4.7, -4.1, 6.8), 700, 3.9, 2.5, "fff4e3", roll=24)
    strip("Silver lining", (5, 1.8, 4), 435, 1.12, 3.8, "d6e5ff")
    strip("Sweep", (-3.5, 3.6, 3.45), 436, 2.4, 0.58, "fffdf9", roll=27)
    strip("Gleam", (0.9, 5.4, 2.1), 480, 4.5, 0.35, "e7f3ff")
    strip("Low bounce", (4.9, -5, 1), 154, 1.58, 3.3, "ffe2b8")
    strip("Low strip", (-5.8, 0.9, 0.4), 295, 0.65, 2.5, "ffac77")


def coords(point):
    x, y, z = point
    a, h = radians(YAW), radians(ELEVATION)
    u = x * cos(a) + y * sin(a)
    v = sin(h) * (y * cos(a) - x * sin(a)) + (z - TARGET[2]) * cos(h)
    return [
        round(100 * (0.5 + u / WIDTH), 4),
        round(100 * (0.5 - v * RATIO / WIDTH), 4),
    ]


if __name__ == "__main__":
    part = sys.argv[1] if len(sys.argv) > 1 else "proof"
    scale = int(os.getenv("SCALE", "2"))
    camera(WIDTH, YAW, ELEVATION, TARGET)
    scene.view_settings.exposure = float(os.getenv("EV", "-0.43"))
    illuminate()
    if part not in ("arm", "fader"):
        plinth()
        platter()
        panel()
        bearing()
        for obj in objects:
            obj["part"] = "base"
    if part in ("arm", "proof"):
        pickup()
    if part in ("fader", "proof"):
        fader()
    print(
        "Projection",
        json.dumps(
            {
                "ratio": RATIO,
                "projection": round(sin(radians(ELEVATION)), 5),
                "vinyl": coords(GROOVE),
                "diameter": round(100 * 3.92 / WIDTH, 4),
                "pivot": coords(BEARING),
                "display": coords((-0.6, -2.063, 0.065)),
                "play": coords((1.709, -1.987, 0.188)),
                "light": coords((1.178, 1.965, 0.04)),
                "fader": coords((2.77, 0.016, 0.17)),
                "min": coords((2.77, -0.90, 0.17)),
                "max": coords((2.77, 0.932, 0.17)),
                "sound": coords((2.517, -1.842, 0.258)),
                "prev": coords((0.657, -1.987, 0.188)),
                "next": coords((1.076, -1.987, 0.188)),
            }
        ),
        flush=True,
    )
    with TemporaryDirectory() as folder:
        plate = frame(Path(folder) / "render.png", scale * 700, scale * 500)
        if part == "fader":
            x, y = coords((2.77, 0.016, 0.17))
            center = round(plate.width * x / 100), round(plate.height * y / 100)
            w, h = 26 * scale, 25 * scale
            layer = plate.crop(
                (center[0] - w, center[1] - h, center[0] + w, center[1] + h)
            )
            develop("phono-fader", layer, 98)
        else:
            develop("phono-" + part, plate, 96 if part == "arm" else 93)
        print("Plate bounds", plate.getbbox(), plate.size, flush=True)

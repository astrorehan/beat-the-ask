"""Small studio for rendering the game's original hardware with Blender Cycles.

This module runs only at asset build time. Players only need a browser.
All parts use the same model units.
"""

import math
import os
from math import cos, pi, radians, sin
from pathlib import Path

import bpy
from mathutils import Vector
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.getenv("PRINT_DIR", str(ROOT / "web" / "art")))
OUT.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
objects = scene.collection.objects
scene.render.engine = "CYCLES"
scene.render.film_transparent = True
scene.render.threads_mode = "FIXED"
scene.render.threads = min(4, os.cpu_count() or 2)
scene.cycles.samples = int(os.getenv("SAMPLES", "24"))
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.02
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 3
scene.cycles.transparent_max_bounces = 4
scene.cycles.sample_clamp_indirect = 5
scene.cycles.sample_clamp_direct = 16
scene.cycles.pixel_filter_type = "BLACKMAN_HARRIS"
scene.cycles.filter_width = 1.15
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.compression = 12
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = float(os.getenv("EV", "-0.25"))
world = bpy.data.worlds.new("Studio")
scene.world = world
world.use_nodes = True
env = world.node_tree.nodes.get("Background")
env.inputs["Color"].default_value = (0.32, 0.35, 0.43, 1)
env.inputs["Strength"].default_value = 0.42


def color(code):
    if isinstance(code, tuple):
        return code

    def channel(n):
        v = int(n, 16) / 255
        return (v / 12.92) if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return tuple(channel(code[i : i + 2]) for i in (0, 2, 4))


def finish(label, hue, metallic=0, roughness=0.3, coat=0, grain=0, strength=0):
    m = bpy.data.materials.new(label)
    m.use_nodes = True
    tree = m.node_tree
    surface = tree.nodes.get("Principled BSDF")
    surface.inputs["Base Color"].default_value = (*color(hue), 1)
    surface.inputs["Metallic"].default_value = metallic
    surface.inputs["Roughness"].default_value = roughness
    surface.inputs["Coat Weight"].default_value = coat
    surface.inputs["Coat Roughness"].default_value = 0.13
    if strength:
        surface.inputs["Emission Color"].default_value = (*color(hue), 1)
        surface.inputs["Emission Strength"].default_value = strength
    if grain:
        noise = tree.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 185
        noise.inputs["Detail"].default_value = 2.0
        bump = tree.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = grain
        bump.inputs["Distance"].default_value = 0.0027
        tree.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        tree.links.new(bump.outputs[0], surface.inputs["Normal"])
    return m


def attach(obj, mat, radius=0, steps=5, smooth=False):
    if mat:
        obj.data.materials.append(mat)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    if radius:
        bevel = obj.modifiers.new("Machined edge", "BEVEL")
        bevel.width = radius
        bevel.segments = steps
        bevel.limit_method = "ANGLE"
        bevel.angle_limit = math.radians(25)
        bevel.harden_normals = True
        normals = obj.modifiers.new("Broad surfaces", "WEIGHTED_NORMAL")
        normals.keep_sharp = True
        normals.weight = 65
    return obj


def solid(name, points, faces, where, material, bevel=0, steps=5, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    objects.link(obj)
    obj.location = where
    return attach(obj, material, bevel, steps, smooth)


def extrude(name, xy, height, where, material, bevel=0, steps=5, smooth=False):
    n = len(xy)
    points = [(x, y, z) for z in (-height / 2, height / 2) for (x, y) in xy]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, j + n, i + n))
    return solid(name, points, faces, where, material, bevel, steps, smooth)


def box(name, pos, size, mat, corners=0.02, edge=0.006, steps=4):
    w, d, h = size
    r = min(w * 0.499, d * 0.499, corners)
    count = 12 if r > 0.13 else 7
    if r < 0.0001:
        loop = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    else:
        loop = []
        for i, (x, y) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for k in range(count + 1):
                angle = pi / 2 * (i + k / count)
                loop.append(
                    (x * (w / 2 - r) + r * cos(angle), y * (d / 2 - r) + r * sin(angle))
                )
    return extrude(name, loop, h, pos, mat, min(edge, h * 0.49), steps, True)


def drum(name, pos, r, h, mat, bevel=0, sides=96, steps=4):
    circle = [
        (r * cos(i * 2 * pi / sides), r * sin(i * 2 * pi / sides)) for i in range(sides)
    ]
    obj = extrude(name, circle, h, pos, mat, min(bevel, h * 0.49), steps, True)
    if not bevel:
        for cap in obj.data.polygons[:2]:
            cap.use_smooth = False
    return obj


def ring(name, pos, r, tube, mat, n=128, m=8):
    vert, faces = [], []
    for i in range(n):
        t = i * 2 * pi / n
        for j in range(m):
            a = j * 2 * pi / m
            ox = r + tube * cos(a)
            vert.append((ox * cos(t), ox * sin(t), tube * sin(a)))
            k, q, z = i * m, ((i + 1) % n) * m, (j + 1) % m
            faces.append((k + j, q + j, q + z, k + z))
    return solid(name, vert, faces, pos, mat, smooth=True)


def pipe(name, points, radius, mat, smooth=True):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.resolution_u = 16
    data.bevel_depth = radius
    data.bevel_resolution = 5
    data.use_fill_caps = True
    path = data.splines.new("BEZIER" if smooth else "POLY")
    if smooth:
        path.bezier_points.add(len(points) - 1)
        for v, p in zip(path.bezier_points, points):
            v.co = p
            v.handle_left_type = "AUTO"
            v.handle_right_type = "AUTO"
    else:
        path.points.add(len(points) - 1)
        for v, p in zip(path.points, points):
            v.co = (*p, 1)
    obj = bpy.data.objects.new(name, data)
    objects.link(obj)
    return attach(obj, mat)


def print_on(text, pos, size, mat, align="CENTER", tracking=1.04, depth=0.0008):
    data = bpy.data.curves.new(text, "FONT")
    data.body = text
    data.align_x = align
    data.align_y = "CENTER"
    data.size = size
    data.space_character = tracking
    data.extrude = depth
    data.bevel_depth = depth * 0.18
    obj = bpy.data.objects.new(text, data)
    objects.link(obj)
    obj.location = pos
    return attach(obj, mat)


def point_at(obj, target):
    obj.rotation_euler = (
        (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )


def camera(width, azimuth, elevation, target=(0, 0, 0)):
    cam = bpy.data.cameras.new("Product camera")
    cam.type = "ORTHO"
    cam.ortho_scale = width
    obj = bpy.data.objects.new("Lens", cam)
    objects.link(obj)
    a, h = radians(azimuth), radians(elevation)
    obj.location = (
        Vector(target) + Vector((cos(h) * sin(a), -cos(h) * cos(a), sin(h))) * 16
    )
    point_at(obj, target)
    scene.camera = obj
    return obj


def strip(name, pos, power, width, length, tint, target=(0, 0, 0), roll=0):
    src = bpy.data.lights.new(name, type="AREA")
    src.energy = power
    src.shape, src.size, src.size_y = "RECTANGLE", width, length
    src.color = color(tint)
    obj = bpy.data.objects.new(name, src)
    objects.link(obj)
    obj.location = pos
    point_at(obj, target)
    if roll:
        obj.rotation_euler.rotate_axis("Z", radians(roll))
    return obj


def frame(path, width, height):
    path = Path(path)
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.filepath = str(path.resolve())
    bpy.ops.render.render(write_still=True)
    with Image.open(path) as original:
        return original.convert("RGBA")


def develop(path, image, quality=94):
    image.save(OUT / (path + ".webp"), method=6, quality=quality, alpha_quality=96)

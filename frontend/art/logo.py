"""Builds the 3D logo from components/logo-shapes.ts.

    blender --background --factory-startup --python art/logo.py

Writes public/logo.glb (solid pieces plus their outlines), art/logo.blend, and the
still render the site shows when a browser cannot draw 3D.
"""
import math, re, sys, tempfile
from pathlib import Path
import bmesh, bpy
from mathutils import Euler, Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
WIDTH = 3.4  # Width of the logo, in scene units
# name, depth, how far forward it sits. Same order as LOGO in logo-shapes.ts.
PIECES = [("page-top", .34, -.10), ("page-foot", .34, -.10), ("clip", .30, .20), ("b", .56, 0), ("lens", .20, .10),
          ("line-1", .26, .20), ("line-2", .26, .14), ("r", .56, -.04), ("tick", .48, .16), ("foot", .30, 0)]
BEVEL = .014

source = (ROOT / "components/logo-shapes.ts").read_text(encoding="utf-8")
tones = dict(re.findall(r'(\w+): "(#\w{6})"', source))
paths = re.findall(r'tone: "(\w+)", d: "([^"]+)"', source)
assert len(paths) == len(PIECES), "logo-shapes.ts changed: update PIECES"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def linear(h):
    return [((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))]


def material(name, color, metal, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*linear(color), 1)
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = metal, rough
    return m


mats = {"forest": material("forest", "#5a6a54", .55, .3), "brass": material("brass", "#d0a569", .75, .28), "leaf": material("leaf", "#8fa680", .3, .3)}
glow = bpy.data.materials.new("wire")
glow.use_nodes = True
nodes = glow.node_tree.nodes
nodes.clear()
e, o = nodes.new("ShaderNodeEmission"), nodes.new("ShaderNodeOutputMaterial")
e.inputs[0].default_value, e.inputs[1].default_value = (*linear(tones["forest"]), 1), 1
glow.node_tree.links.new(e.outputs[0], o.inputs[0])

# Bring the outlines in, one file per piece so the order is certain
curves = []
for (tone, d), (name, *_) in zip(paths, PIECES):
    f = Path(tempfile.gettempdir()) / "briefready-piece.svg"
    f.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000"><path d="{d}"/></svg>')
    before = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=str(f))
    (obj,) = set(bpy.data.objects) - before
    obj.name = name
    curves.append(obj)
    f.unlink()

bpy.context.view_layer.update()
corners = [o.matrix_world @ Vector(c) for o in curves for c in o.bound_box]
lo = Vector([min(c[i] for c in corners) for i in range(3)])
hi = Vector([max(c[i] for c in corners) for i in range(3)])
k, mid = WIDTH / (hi.x - lo.x), (lo + hi) / 2


def mesh_of(obj, name):
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.name = name
    return me


def add(name, me, mat, parent=None):
    n = bpy.data.objects.new(name, me)
    me.materials.clear()
    me.materials.append(mat)
    scene.collection.objects.link(n)
    n.parent = parent
    return n


def tidy(bm):
    """Drops the points Blender puts along straight lines"""
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(.4), verts=bm.verts, edges=bm.edges)


solids, wires = [], []
for obj, (tone, _), (name, depth, z) in zip(curves, paths, PIECES):
    c = obj.data
    c.transform(Matrix.Scale(k, 4) @ Matrix.Translation(-mid) @ obj.matrix_world)
    obj.matrix_world.identity()
    for point in (p for spline in c.splines for p in spline.bezier_points):
        point.radius = 1  # The scaling above multiplies this, and it thickens the extrusion
    c.dimensions, c.fill_mode, c.resolution_u = "2D", "BOTH", 10
    bpy.context.view_layer.update()

    # Outline: front, back, and a line wherever the shape has a corner
    flat = mesh_of(obj, "flat")
    bm = bmesh.new()
    bm.from_mesh(flat)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    tidy(bm)
    rim = [(e.verts[0].co.copy(), e.verts[1].co.copy()) for e in bm.edges if len(e.link_faces) == 1]
    sharp = []
    for v in bm.verts:
        out = [e.other_vert(v).co - v.co for e in v.link_edges if len(e.link_faces) == 1]
        if len(out) == 2 and out[0].angle(out[1]) < math.radians(155):
            sharp.append(v.co.copy())
    bm.free()
    verts, edges = [], []
    for side in (depth / 2, -depth / 2):
        for a, b in rim:
            edges.append((len(verts), len(verts) + 1))
            verts += [(a.x, a.y, side), (b.x, b.y, side)]
    for v in sharp:
        edges.append((len(verts), len(verts) + 1))
        verts += [(v.x, v.y, depth / 2), (v.x, v.y, -depth / 2)]

    c.extrude, c.bevel_depth, c.offset, c.bevel_resolution = depth / 2 - BEVEL, BEVEL, -BEVEL, 2
    bpy.context.view_layer.update()
    me = mesh_of(obj, name)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    tidy(bm)
    bm.to_mesh(me)
    bm.free()
    bpy.data.objects.remove(obj)
    piece = add(name, me, mats[tone])
    # Each piece turns around its own middle
    box = [Vector(b) for b in piece.bound_box]
    centre = sum(box, Vector()) / 8
    centre.z = 0
    piece.data.transform(Matrix.Translation(-centre))
    piece.location = centre + Vector((0, 0, z))
    wm = bpy.data.meshes.new(name + "-wire")
    wm.from_pydata([Vector(v) - centre for v in verts], edges, [])
    wires.append(add(name + "-wire", wm, glow, piece))
    solids.append(piece)

bpy.ops.object.select_all(action="DESELECT")
for p in solids:
    p.select_set(True)
bpy.context.view_layer.objects.active = solids[0]
bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
for p in solids:  # Keeps the large faces flat and only the bevels round
    p.modifiers.new("flat faces", "WEIGHTED_NORMAL").keep_sharp = True
    bpy.context.view_layer.objects.active = p
    bpy.ops.object.modifier_apply(modifier="flat faces")
for p in solids + wires:
    p.select_set(True)
(ROOT / "public").mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(ROOT / "public/logo.glb"), use_selection=True, export_yup=False, use_mesh_edges=True, export_texcoords=False, export_animations=False, export_apply=False)

# Stills
cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
cam.location, cam.data.sensor_fit, cam.data.angle = (0, 0, 9), "VERTICAL", math.radians(20.5)
scene.collection.objects.link(cam)
scene.camera = cam


def light(color, power, w, h, at):
    l = bpy.data.lights.new("strip", "AREA")
    l.shape, l.size, l.size_y, l.energy, l.color = "RECTANGLE", w, h, power, linear(color)
    n = bpy.data.objects.new("strip", l)
    n.location = at
    n.rotation_euler = (-Vector(at)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(n)


light("#fff3dc", 700, 5, 7, (-7, 2, 4))
light("#ffffff", 500, 7, 1.6, (1, 7, 3))
light("#c5d6b0", 600, 3, 8, (8, 0, 1))
light("#e8d3ae", 200, 9, 1, (0, -6, 5))
light("#fff8ea", 420, 9, 9, (2, 2, 10))
scene.world = bpy.data.worlds.new("world")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (*linear("#b9b69c"), 1)

pivot = bpy.data.objects.new("logo", None)
scene.collection.objects.link(pivot)
for p in solids:
    p.parent = pivot
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "art/logo.blend"))

scene.render.engine = "CYCLES"
scene.cycles.samples, scene.cycles.use_denoising = 96, True
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 1200, 900
scene.render.image_settings.file_format, scene.render.image_settings.color_mode, scene.render.image_settings.quality = "WEBP", "RGBA", 84
scene.view_settings.view_transform = "AgX"

for w in wires:
    w.hide_render = True
pivot.rotation_euler = Euler((.12, -.42, 0))
scene.render.filepath = str(ROOT / "public/logo-confirmed.webp")
bpy.ops.render.render(write_still=True)

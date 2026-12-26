"""Wordless render of an explainer figure (called by scripts/blog/explainer-figures.mjs).

  blender -b --factory-startup -P scripts/blender/render-explainer.py -- job.json

The GLB holds the real IFC geometry, one object per element, named by its key.
This script only gives elements a finish, a place (group offsets, for pulled
apart views), light and a camera. It writes a transparent PNG with the contact
shadow, and the picture coordinates of each label anchor: always a point of the
labelled element that the camera really sees.

Groups marked `xray` get a second picture of their own, with everything else
hidden, so the page can show them through a building that stays solid.
"""
import json
import math
import sys

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

job = json.load(open(sys.argv[sys.argv.index('--') + 1], encoding='utf-8'))
W, H = job['width'], job['height']


def linear(hexa):
    out = []
    for i in (1, 3, 5):
        c = int(hexa[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=job['glb'])
meshes = {o.name: o for o in scene.objects if o.type == 'MESH'}


def material(name, spec):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = linear(spec['color'])
    bsdf.inputs['Roughness'].default_value = spec.get('roughness', 0.75)
    bsdf.inputs['Specular IOR Level'].default_value = spec.get('specular', 0.25)
    if spec.get('glow'):
        bsdf.inputs['Emission Color'].default_value = linear(spec['color'])
        bsdf.inputs['Emission Strength'].default_value = spec['glow']
    if spec.get('alpha'):
        bsdf.inputs['Alpha'].default_value = spec['alpha']
    if spec.get('bevel'):
        # Shading only: catches light on edges, the mesh stays as it is.
        b = nodes.new('ShaderNodeBevel')
        b.inputs['Radius'].default_value = spec['bevel']
        links.new(b.outputs['Normal'], bsdf.inputs['Normal'])
    return m


xray = [n for n, g in job['groups'].items() if g.get('xray')]
group_of = {}
for name, g in job['groups'].items():
    mat = material(name, g['finish'])
    dx, dy, dz = g.get('offset', [0, 0, 0])
    for key in g['keys']:
        o = meshes[key]
        o.data.materials.clear()
        o.data.materials.append(mat)
        o.location += Vector((dx, -dz, dy))
        group_of[key] = name
bpy.context.view_layer.update()
corners = [o.matrix_world @ v.co for o in meshes.values() for v in o.data.vertices]
lo = Vector([min(p[i] for p in corners) for i in range(3)])
hi = Vector([max(p[i] for p in corners) for i in range(3)])
centre, size = (lo + hi) / 2, (hi - lo).length

# Ground: only its shadow is kept, the paper colour comes from the page.
bpy.ops.mesh.primitive_plane_add(size=size * 40, location=(centre.x, centre.y, lo.z - size * 0.0005))
ground = bpy.context.object
ground.is_shadow_catcher = True

def band(points, closed, width, z):
    """A flat line on the ground: one quad per stretch, longer by half a width to close corners."""
    vs, fs = [], []
    pts = [Vector((x - job['origin'][0], -(y - job['origin'][2]))) for x, y in points]
    for a, b in zip(pts, pts[1:] + pts[:1] if closed else pts[1:]):
        t = (b - a).normalized()
        n = Vector((-t.y, t.x)) * width / 2
        a, b = a - t * width / 2, b + t * width / 2
        k = len(vs)
        vs += [(*(a - n), z), (*(b - n), z), (*(b + n), z), (*(a + n), z)]
        fs.append((k, k + 1, k + 2, k + 3))
    return vs, fs


for i, line in enumerate(job.get('outlines', [])):
    vs, fs = band(line['points'], line.get('closed', True), line['width'], lo.z + size * 0.0004)
    if line.get('arrow'):
        a, b = (Vector((x - job['origin'][0], -(y - job['origin'][2]))) for x, y in line['points'][-2:])
        t = (b - a).normalized()
        n, k, w = Vector((-t.y, t.x)), len(vs), line['width'] * line['arrow']
        vs += [(*(b - n * w), lo.z + size * 0.0004), (*(b + t * w * 1.4), lo.z + size * 0.0004), (*(b + n * w), lo.z + size * 0.0004)]
        fs.append((k, k + 1, k + 2))
    me = bpy.data.meshes.new(f'outline{i}')
    me.from_pydata(vs, [], fs)
    me.materials.append(material(f'outline{i}', {'color': line['color'], 'roughness': 0.9, 'specular': 0}))
    ob = bpy.data.objects.new(f'outline{i}', me)
    ob.visible_shadow = False
    scene.collection.objects.link(ob)
    corners += [Vector(v) for v in vs]

# Camera: direction from the spec, then distance and shift so the model fills `frame`.
c = job['camera']
az, el = math.radians(c['azimuth']), math.radians(c['elevation'])
view = Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.sensor_width = 36
cam.data.lens = c.get('lens', 70)
cam.rotation_euler = (-view).to_track_quat('-Z', 'Y').to_euler()
f = cam.data.lens / 36
rot = cam.rotation_euler.to_matrix().transposed()
local = [rot @ (p - centre) for p in corners]
x0, y0, x1, y1 = c['frame']  # picture fractions, y down


def extent(d):
    xs = [f * p.x / (d - p.z) for p in local]
    ys = [f * p.y / (d - p.z) for p in local]
    return min(xs), max(xs), min(ys), max(ys)


near, far = max(p.z for p in local) * 1.02, size * 60
for _ in range(50):
    d = (near + far) / 2
    a, b, e, g = extent(d)
    if b - a > (x1 - x0) or (g - e) > (y1 - y0) * H / W:
        near = d
    else:
        far = d
a, b, e, g = extent(far)
cam.location = centre + view * far
cam.data.shift_x = (a + b) / 2 - ((x0 + x1) / 2 - 0.5)
cam.data.shift_y = (e + g) / 2 - (0.5 - (y0 + y1) / 2) * H / W
if c.get('unconverted'):
    # The real export error: scene axes (Y up) written into the file as they are, then
    # read as IFC axes (Z up). Position, direction and up all turn by the same swap.
    cam.data.shift_x = cam.data.shift_y = 0
    o = Vector((job['origin'][0], -job['origin'][2], job['origin'][1]))

    def misread(v):  # Blender axes are IFC axes; the scene triple of (x, y, z) is (x, z, -y)
        return Vector((v.x, v.z, -v.y))

    pose = [misread(cam.location + o) - o] + [misread(v) for v in (view, cam.rotation_euler.to_matrix() @ Vector((0, 1, 0)))]
    back, up = pose[1].normalized(), pose[2].normalized()
    right = up.cross(back)
    cam.matrix_world = Matrix((right, up, back)).transposed().to_4x4()
    cam.location = pose[0]
elif c.get('straight'):
    cam.data.shift_x = cam.data.shift_y = 0
cam.data.clip_start, cam.data.clip_end = size * 0.001, far + size * 40

# Light: large soft sun from the front right, warm sky fill.
light = job.get('light') or {}
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
scene.collection.objects.link(sun)
sun.data.energy = light.get('sun', 2.05)
sun.data.angle = math.radians(light.get('softness', 9))
sun.data.color = (1.0, 0.965, 0.91)
sa, se = math.radians(c['azimuth'] + light.get('side', 32)), math.radians(light.get('height', 58))
sun.rotation_euler = Vector((math.cos(se) * math.cos(sa), math.cos(se) * math.sin(sa), math.sin(se))).to_track_quat('Z', 'Y').to_euler()
world = bpy.data.worlds.new('sky')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (1.0, 0.975, 0.94, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = light.get('sky', 0.55)

r = scene.render
r.engine = 'CYCLES'
r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100
r.film_transparent = True
r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGBA', '8'
scene.view_settings.view_transform = 'Standard'
cy = scene.cycles
cy.samples, cy.use_denoising, cy.max_bounces = job.get('samples', 160), True, 6
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        if any(x.type == kind for x in prefs.devices):
            for x in prefs.devices:
                x.use = x.type == kind
            cy.device = 'GPU'
            break
    except TypeError:
        continue

# Anchors: rays over the picture, to know which group is visible where.
def search_tree(names):
    verts, faces, owner = [], [], []
    for key, name in group_of.items():
        if name not in names:
            continue
        o, base = meshes[key], len(verts)
        verts += [o.matrix_world @ v.co for v in o.data.vertices]
        for p in o.data.polygons:
            faces.append([base + i for i in p.vertices])
            owner.append(key)
    return BVHTree.FromPolygons(verts, faces), owner


# A group shown by x-ray is looked for among its peers, the rest as they really appear.
trees = {False: search_tree(set(job['groups']))}
if xray:
    trees[True] = search_tree(set(xray))
bpy.context.view_layer.update()
frame = [cam.matrix_world @ p for p in cam.data.view_frame(scene=scene)]  # tr, br, bl, tl
tr, br, bl, tl = frame
NX, NY = 400, 225


def seen(i, j, tree, owner):
    u, v = (i + 0.5) / NX, (j + 0.5) / NY
    top, bottom = tl.lerp(tr, u), bl.lerp(br, u)
    direction = (top.lerp(bottom, v) - cam.location).normalized()
    index = tree.ray_cast(cam.location, direction)[2]
    return None if index is None else owner[index]


grids = {k: [[seen(i, j, *t) for i in range(NX)] for j in range(NY)] for k, t in trees.items()}
anchors = []
for a in job['anchors']:
    ax, ay = a['near'][0] * NX, a['near'][1] * NY
    best, grid = None, grids[a['group'] in xray]
    for j in range(1, NY - 1):
        for i in range(1, NX - 1):
            if group_of.get(grid[j][i]) != a['group']:
                continue
            inside = sum(grid[j + q][i + p] == grid[j][i] for p, q in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            score = math.hypot(i - ax, j - ay) + (4 - inside) * 1.5
            if best is None or score < best[0]:
                best = (score, i, j)
    anchors.append(None if best is None else [(best[1] + 0.5) / NX, (best[2] + 0.5) / NY, grid[best[2]][best[1]]])
dims = []
for m in job.get('dims') or []:
    pair = []
    for q in (m['from'], m['to']):
        v = world_to_camera_view(scene, cam, Vector((q[0] - job['origin'][0], -(q[2] - job['origin'][2]), q[1] - job['origin'][1])))
        pair.append([v.x, 1 - v.y])
    dims.append(pair)
json.dump({'anchors': anchors, 'dims': dims, 'visible': {g: sum(group_of.get(k) == g for row in grids[g in xray] for k in row) for g in job['groups']}, 'device': cy.device}, open(job['meta'], 'w'))

if job.get('noGround'):
    ground.hide_render = True
r.filepath = job['png']
bpy.ops.render.render(write_still=True)

if xray:
    ground.hide_render = True
    for key, name in group_of.items():
        meshes[key].hide_render = name not in xray
    r.filepath = job['xray']
    bpy.ops.render.render(write_still=True)

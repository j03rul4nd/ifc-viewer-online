"""Render the /pricing/ story clip from the real Hotel Vela IFC models.

Story (20 s, text-free so captions stay in HTML and localise x10):
  0-5 s    the federated model (structure + architecture) assembles storey by storey
  5-8 s    an inspection plane sweeps up; elements with issues light up red
  8-14 s   the issues turn green one by one
  14-20 s  colours settle back to the clean model; calm push-in on the delivered tower

Usage (Blender 4.5 with the Bonsai add-on, which ships ifcopenshell):
  blender -b -P scripts/blender/render-pricing-vsl.py -- [--out public/media/pricing]
          [--format wide|tall|both] [--stills-only] [--frames 1-480]

Outputs per format: pricing-story[-vertical].mp4 (H.264, no audio) and a .jpg poster
(the final "delivered" frame). Geometry is the shipped IFC, untouched; colours are
diagnostic render materials only and are never written back to the models.
"""

import math
import os
import sys

import bpy
from mathutils import Vector

FPS = 24
FRAMES = 20 * FPS
MODELS = (
    "public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-S-0002.ifc",
    "public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc",
)
SKIP = ("IfcSpace", "IfcOpeningElement", "IfcVirtualElement", "IfcAnnotation")


def srgb(hex_colour):
    """CSS hex -> linear RGB (Blender works in linear)."""
    out = []
    for i in (1, 3, 5):
        c = int(hex_colour[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


# Site tokens (scripts/seo/generate-pricing-pages.ts, dark theme).
CANVAS = srgb("#100f0c")
PANEL = srgb("#181714")
ACCENT = srgb("#55cac3")
ISSUE = srgb("#e0533d")
FIXED = srgb("#3fbf86")


def arg(name, default=None):
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if name in argv:
        i = argv.index(name)
        return argv[i + 1] if i + 1 < len(argv) and not argv[i + 1].startswith("--") else True
    return default


# ---------------------------------------------------------------- materials
def material(name, base, metallic=0.0, roughness=0.5, glow=1.1):
    """Principled material whose tint/glow is driven by the object's colour.

    obj.color.rgb = tint, obj.color.a = amount (0 = plain model colour)."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    info = nt.nodes.new("ShaderNodeObjectInfo")
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs["A"].default_value = (*base, 1.0)
    nt.links.new(info.outputs["Alpha"], mix.inputs["Factor"])
    nt.links.new(info.outputs["Color"], mix.inputs["B"])
    nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    strength = nt.nodes.new("ShaderNodeMath")
    strength.operation = "MULTIPLY"
    strength.inputs[1].default_value = glow
    nt.links.new(info.outputs["Alpha"], strength.inputs[0])
    nt.links.new(info.outputs["Color"], bsdf.inputs["Emission Color"])
    nt.links.new(strength.outputs[0], bsdf.inputs["Emission Strength"])
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def class_material(mats, ifc_class, name):
    if ifc_class in ("IfcCurtainWall",) or "Glazing" in name:
        return mats["glass"]
    if ifc_class in ("IfcRailing",):
        return mats["glass"]
    if ifc_class in ("IfcMember", "IfcDoor", "IfcWindow", "IfcStairFlight", "IfcStair"):
        return mats["metal"]
    if ifc_class in ("IfcPlate",) or "Louvre" in name:
        return mats["spandrel"]
    return mats["concrete"]


# ---------------------------------------------------------------- geometry
def import_models(root, mats):
    import ifcopenshell
    import ifcopenshell.geom

    settings = ifcopenshell.geom.settings()
    settings.set(settings.USE_WORLD_COORDS, True)
    objects = []
    for rel in MODELS:
        model = ifcopenshell.open(os.path.join(root, rel))
        discipline = "S" if "-S-" in rel else "A"
        it = ifcopenshell.geom.iterator(settings, model, max(1, os.cpu_count() // 2),
                                        exclude=[e for c in SKIP for e in model.by_type(c)])
        if not it.initialize():
            continue
        while True:
            shape = it.get()
            element = model.by_id(shape.id)
            v, f = shape.geometry.verts, shape.geometry.faces
            if len(v) >= 9 and len(f) >= 3:
                verts = [Vector(v[i:i + 3]) for i in range(0, len(v), 3)]
                centre = sum(verts, Vector()) / len(verts)
                mesh = bpy.data.meshes.new(element.GlobalId)
                mesh.from_pydata([p - centre for p in verts], [],
                                 [f[i:i + 3] for i in range(0, len(f), 3)])
                mesh.validate()
                obj = bpy.data.objects.new(element.Name or element.is_a(), mesh)
                obj.location = centre
                obj.color = (1, 1, 1, 0)
                obj["ifc_class"] = element.is_a()
                obj["discipline"] = discipline
                mesh.materials.append(class_material(mats, element.is_a(), element.Name or ""))
                bpy.context.scene.collection.objects.link(obj)
                objects.append(obj)
            if not it.next():
                break
    return objects


def bounds(objects):
    lo = Vector((1e9, 1e9, 1e9))
    hi = Vector((-1e9, -1e9, -1e9))
    for obj in objects:
        for corner in obj.bound_box:
            p = obj.matrix_world @ Vector(corner)
            lo = Vector(map(min, lo, p))
            hi = Vector(map(max, hi, p))
    return lo, hi


def key(obj, path, frame, value, index=-1):
    setattr(obj, path, value) if index < 0 else getattr(obj, path).__setitem__(index, value)
    obj.keyframe_insert(path, frame=frame, index=index)


def tint(obj, frame, rgb, amount):
    obj.color = (*rgb, amount)
    obj.keyframe_insert("color", frame=frame)


# ---------------------------------------------------------------- story
def animate(objects, lo, hi):
    height = hi.z - lo.z
    bpy.context.view_layer.update()
    # 1) Assembly: structure leads, architecture follows; storeys bottom-up.
    for obj in objects:
        rel = (obj.location.z - lo.z) / height
        # Pre-roll: the podium and lower storeys are already built at frame 1.
        start = -40 + rel * 110 + (0 if obj["discipline"] == "S" else 14)
        end = start + 16
        final = obj.location.copy()
        obj.scale = (0.001, 0.001, 0.001)
        obj.location = final + Vector((0, 0, 4.0))
        obj.keyframe_insert("scale", frame=start)
        obj.keyframe_insert("location", frame=start)
        obj.scale = (1, 1, 1)
        obj.location = final
        obj.keyframe_insert("scale", frame=end)
        obj.keyframe_insert("location", frame=end)

    # 2) Pick visible facade elements spread over the height as "issues".
    candidates = [o for o in objects if o["ifc_class"] in ("IfcCurtainWall",)
                  and o["discipline"] == "A" and max(o.dimensions) > 15.0]
    candidates.sort(key=lambda o: (o.location.z, o.name))
    count = min(9, len(candidates))
    issues = [candidates[int((i + 0.5) * len(candidates) / count)] for i in range(count)]
    print(f"[vsl] {len(objects)} elements, {len(issues)} issues")

    scan_start, scan_end = 120, 192
    for obj in issues:
        rel = (obj.location.z - lo.z) / height
        hit = int(scan_start + rel * (scan_end - scan_start))
        tint(obj, 0, ISSUE, 0.0)
        tint(obj, hit, ISSUE, 0.0)
        tint(obj, hit + 6, ISSUE, 1.0)
    # 3) Fix one by one (top-down reads as a checklist being cleared).
    for i, obj in enumerate(sorted(issues, key=lambda o: -o.location.z)):
        at = 204 + i * int(120 / max(1, len(issues)))
        tint(obj, at, ISSUE, 1.0)
        tint(obj, at + 8, FIXED, 1.0)
        tint(obj, 336, FIXED, 1.0)
        tint(obj, 372, FIXED, 0.0)

    # Inspection plane sweeping bottom -> top.
    size = max(hi.x - lo.x, hi.y - lo.y) * 0.75
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    plane = bpy.context.object
    plane.name = "Inspection plane"
    plane.scale = (size * 1.1, size * 1.1, 1)
    mat = bpy.data.materials.new("Scan")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    emit.inputs["Color"].default_value = (*ACCENT, 1)
    emit.inputs["Strength"].default_value = 1.6
    clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = 0.10
    nt.links.new(clear.outputs[0], mix.inputs[1])
    nt.links.new(emit.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = "BLENDED"
    plane.data.materials.append(mat)
    plane.hide_render = True
    plane.keyframe_insert("hide_render", frame=scan_start - 1)
    plane.hide_render = False
    plane.keyframe_insert("hide_render", frame=scan_start)
    key(plane, "location", scan_start, lo.z - 0.5, index=2)
    key(plane, "location", scan_end, hi.z + 0.5, index=2)
    plane.hide_render = True
    plane.keyframe_insert("hide_render", frame=scan_end + 1)

    for action in bpy.data.actions:
        for fc in action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.easing = "EASE_IN_OUT"
    plane.animation_data.action.fcurves.find("location", index=2).keyframe_points[0].interpolation = "LINEAR"


def camera_rig(lo, hi, tall):
    centre = (lo + hi) / 2
    height = hi.z - lo.z
    pivot = bpy.data.objects.new("Pivot", None)
    pivot.location = (centre.x, centre.y, lo.z + height * 0.42)
    bpy.context.scene.collection.objects.link(pivot)
    cam_data = bpy.data.cameras.new("Camera")
    cam_data.lens = 34.0 if tall else 32.0
    cam_data.sensor_fit = "VERTICAL" if tall else "HORIZONTAL"
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    cam.parent = pivot
    track = cam.constraints.new("TRACK_TO")
    target = bpy.data.objects.new("Target", None)
    target.location = pivot.location
    bpy.context.scene.collection.objects.link(target)
    track.target = target
    track.track_axis = "TRACK_NEGATIVE_Z"
    track.up_axis = "UP_Y"
    bpy.context.scene.camera = cam

    dist = height * (2.7 if tall else 2.25)
    # Keyed before frame 1 so the camera is already moving on the first frame.
    key(pivot, "rotation_euler", -90, math.radians(-80), index=2)
    key(pivot, "rotation_euler", FRAMES, math.radians(38), index=2)
    key(cam, "location", 1, Vector((0, -dist * 1.12, height * 0.30)))
    key(cam, "location", 200, Vector((0, -dist, height * 0.22)))
    key(cam, "location", 336, Vector((0, -dist, height * 0.20)))
    key(cam, "location", FRAMES, Vector((0, -dist * 0.88, height * 0.08)))
    key(target, "location", 1, pivot.location.copy())
    key(target, "location", FRAMES, pivot.location + Vector((0, 0, height * 0.06)))
    for fc in pivot.animation_data.action.fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "SINE"
            kp.easing = "EASE_IN_OUT"


def stage(lo, hi):
    scene = bpy.context.scene
    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*CANVAS, 1)
    bg.inputs["Strength"].default_value = 1.0
    # The camera sees the site canvas; the model is lit by a soft neutral sky.
    nt = world.node_tree
    sky = nt.nodes.new("ShaderNodeBackground")
    sky.inputs["Color"].default_value = (0.55, 0.60, 0.68, 1)
    sky.inputs["Strength"].default_value = 0.55
    path = nt.nodes.new("ShaderNodeLightPath")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(path.outputs["Is Camera Ray"], mix.inputs[0])
    nt.links.new(sky.outputs[0], mix.inputs[1])
    nt.links.new(bg.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes["World Output"].inputs["Surface"])

    centre = (lo + hi) / 2
    bpy.ops.mesh.primitive_circle_add(vertices=96, radius=(hi.z - lo.z) * 3.0, fill_type="NGON",
                                      location=(centre.x, centre.y, lo.z - 0.05))
    ground = bpy.context.object
    ground.name = "Ground"
    gm = bpy.data.materials.new("Ground")
    gm.use_nodes = True
    gb = gm.node_tree.nodes["Principled BSDF"]
    gb.inputs["Base Color"].default_value = (*srgb("#0a0908"), 1)
    gb.inputs["Roughness"].default_value = 0.85
    # Radial falloff to transparent: the camera then sees the canvas-coloured
    # world past the edge, so the disc never reads as a horizon line.
    nt = gm.node_tree
    coords = nt.nodes.new("ShaderNodeTexCoord")
    dist = nt.nodes.new("ShaderNodeVectorMath")
    dist.operation = "DISTANCE"
    dist.inputs[1].default_value = (0.5, 0.5, 0.5)
    nt.links.new(coords.outputs["Generated"], dist.inputs[0])
    fade = nt.nodes.new("ShaderNodeMapRange")
    fade.interpolation_type = "SMOOTHSTEP"
    fade.inputs["From Min"].default_value = 0.08
    fade.inputs["From Max"].default_value = 0.34
    nt.links.new(dist.outputs["Value"], fade.inputs["Value"])
    clear = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(fade.outputs["Result"], mix.inputs[0])
    nt.links.new(gb.outputs[0], mix.inputs[1])
    nt.links.new(clear.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    if hasattr(gm, "surface_render_method"):
        gm.surface_render_method = "BLENDED"
    ground.data.materials.append(gm)

    bpy.ops.object.light_add(type="SUN", location=(0, 0, 200))
    sun = bpy.context.object
    sun.rotation_euler = (math.radians(52), math.radians(8), math.radians(-38))
    sun.data.energy = 3.2
    sun.data.angle = math.radians(3)
    sun.data.color = (1.0, 0.95, 0.88)
    bpy.ops.object.light_add(type="SUN", location=(0, 0, 200))
    fill = bpy.context.object
    fill.rotation_euler = (math.radians(70), 0, math.radians(150))
    fill.data.energy = 0.7
    fill.data.color = (0.75, 0.88, 1.0)
    fill.data.use_shadow = False

    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.eevee.taa_render_samples = 24
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = FRAMES


def encode(scene, path, kbps):
    scene.render.image_settings.file_format = "FFMPEG"
    ff = scene.render.ffmpeg
    ff.format = "MPEG4"
    ff.codec = "H264"
    ff.constant_rate_factor = "NONE"
    ff.video_bitrate = kbps
    ff.maxrate = int(kbps * 1.4)
    ff.minrate = 0
    ff.buffersize = kbps * 2
    ff.ffmpeg_preset = "BEST"
    ff.gopsize = FPS * 2
    ff.audio_codec = "NONE"
    scene.render.filepath = path


def main():
    root = os.getcwd()
    out_dir = os.path.abspath(arg("--out", "public/media/pricing"))
    os.makedirs(out_dir, exist_ok=True)
    fmt = arg("--format", "both")

    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    mats = {
        "concrete": material("Concrete", srgb("#c9c6bd"), roughness=0.82),
        "glass": material("Glass", srgb("#3a5566"), metallic=0.55, roughness=0.16),
        "metal": material("Metal", srgb("#a9adb0"), metallic=0.7, roughness=0.3),
        "spandrel": material("Spandrel", srgb("#8f8a80"), metallic=0.15, roughness=0.45),
    }
    objects = import_models(root, mats)
    bpy.context.view_layer.update()
    lo, hi = bounds(objects)
    print(f"[vsl] bounds {tuple(round(c, 1) for c in lo)} -> {tuple(round(c, 1) for c in hi)}")
    stage(lo, hi)
    animate(objects, lo, hi)
    scene = bpy.context.scene

    formats = {"wide": (1280, 720, "pricing-story"), "tall": (720, 1280, "pricing-story-vertical")}
    for name in (formats if fmt == "both" else [fmt]):
        w, h, stem = formats[name]
        for o in [o for o in bpy.data.objects if o.type in ("CAMERA", "EMPTY")]:
            bpy.data.objects.remove(o)
        camera_rig(lo, hi, name == "tall")
        scene.render.resolution_x, scene.render.resolution_y = w, h
        scene.render.resolution_percentage = 100

        stills = arg("--stills")
        if stills:
            scene.render.image_settings.file_format = "JPEG"
            for f in str(stills).split(","):
                scene.frame_set(int(f))
                scene.render.filepath = os.path.join(out_dir, f"{stem}-f{int(f):03d}.jpg")
                bpy.ops.render.render(write_still=True)
            continue

        scene.render.image_settings.file_format = "JPEG"
        scene.render.image_settings.quality = 84
        scene.frame_set(FRAMES - 6)
        scene.render.filepath = os.path.join(out_dir, f"{stem}.jpg")
        bpy.ops.render.render(write_still=True)

        frames = arg("--frames")
        if frames:
            a, b = str(frames).split("-")
            scene.frame_start, scene.frame_end = int(a), int(b)
        encode(scene, os.path.join(out_dir, f"{stem}.mp4"), 760 if name == "wide" else 720)
        scene.render.use_file_extension = False
        bpy.ops.render.render(animation=True)
        scene.render.use_file_extension = True
        scene.frame_start, scene.frame_end = 1, FRAMES
        print(f"[vsl] wrote {stem}.mp4")


main()

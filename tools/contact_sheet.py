"""Inspect one source file: write a JSON report and a 3-view contact sheet.
blender -b --factory-startup --disable-autoexec -P tools/contact_sheet.py -- <src> <out_basename>
Sources are opened read-only; nothing is ever saved back.
"""
import bpy, sys, os, json, math, traceback
from mathutils import Vector
src, out = sys.argv[sys.argv.index('--') + 1:][:2]
if src.lower().endswith('.fbx'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=src)
else:
    bpy.ops.wm.open_mainfile(filepath=src, load_ui=False, use_scripts=False)
sc = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
rep = {'file': src, 'objects': [], 'materials': [], 'missing_images': [], 'scenes': [s.name for s in bpy.data.scenes]}
tot = 0
boxes = []
for o in sc.objects:
    e = {'name': o.name, 'type': o.type, 'loc': [round(v, 3) for v in o.matrix_world.translation], 'dim': [round(v, 3) for v in o.dimensions],
         'mods': [m.type for m in o.modifiers], 'hide': o.hide_render, 'parent': o.parent.name if o.parent else None,
         'mats': [s.material.name for s in o.material_slots if s.material]}
    if o.type in ('MESH', 'CURVE', 'FONT', 'SURFACE') and not o.hide_render:
        try:
            ev = o.evaluated_get(dg); me = ev.to_mesh(); me.calc_loop_triangles()
            e['tris'] = len(me.loop_triangles); tot += e['tris']
            if len(me.vertices):
                cs = [o.matrix_world @ Vector(c) for c in ev.bound_box]
                lo = Vector([min(c[i] for c in cs) for i in range(3)]); hi = Vector([max(c[i] for c in cs) for i in range(3)])
                e['min'] = [round(v, 3) for v in lo]; e['max'] = [round(v, 3) for v in hi]
                boxes.append((o, lo, hi))
            ev.to_mesh_clear()
        except Exception as ex: e['err'] = str(ex)
    rep['objects'].append(e)
for m in bpy.data.materials:
    d = {'name': m.name, 'users': m.users}
    try:
        if m.node_tree:
            d['nodes'] = sorted({n.type for n in m.node_tree.nodes})
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED':
                    d['base'] = [round(v, 3) for v in n.inputs['Base Color'].default_value][:3]
                    d['metal'] = round(n.inputs['Metallic'].default_value, 2); d['rough'] = round(n.inputs['Roughness'].default_value, 2)
                    d['emit'] = [round(v, 3) for v in n.inputs['Emission Color'].default_value][:3]; d['emitS'] = round(n.inputs['Emission Strength'].default_value, 2)
                if n.type == 'EMISSION':
                    d['emission'] = [round(v, 3) for v in n.inputs['Color'].default_value][:3]; d['strength'] = round(n.inputs['Strength'].default_value, 2)
    except Exception as ex: d['err'] = str(ex)
    rep['materials'].append(d)
for im in bpy.data.images:
    if im.source == 'FILE' and not im.packed_file and not os.path.exists(bpy.path.abspath(im.filepath)): rep['missing_images'].append(im.filepath)
rep['triangles'] = tot
json.dump(rep, open(out + '.json', 'w'), indent=1)
if not boxes: sys.exit(0)
# frame: ignore huge ground planes / outliers when there are plenty of other objects
sizes = sorted((hi - lo).length for _, lo, hi in boxes)
lo = Vector([min(b[1][i] for b in boxes) for i in range(3)]); hi = Vector([max(b[2][i] for b in boxes) for i in range(3)])
c = (lo + hi) / 2; r = max((hi - lo).length / 2, .01)
for o in list(sc.objects):
    if o.type == 'LIGHT': o.hide_render = True
for vl in sc.view_layers: vl.use = vl == sc.view_layers[0]
w = bpy.data.worlds.new('cs'); sc.world = w
try: w.use_nodes = True
except Exception: pass
w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .35, .4, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1
sd = bpy.data.lights.new('cs', 'SUN'); sd.energy = 3; so = bpy.data.objects.new('cs', sd); sc.collection.objects.link(so); so.rotation_euler = (.7, .3, .5)
cd = bpy.data.cameras.new('cs'); cd.type = 'ORTHO'; cam = bpy.data.objects.new('cs', cd); sc.collection.objects.link(cam); sc.camera = cam
cd.clip_start = r * .01; cd.clip_end = r * 10
for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT', 'BLENDER_WORKBENCH'):
    try: sc.render.engine = eng; break
    except Exception: pass
try: sc.eevee.taa_render_samples = 8
except Exception: pass
sc.render.use_compositing = False; sc.render.use_sequencer = False
sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'; sc.render.film_transparent = False
sc.view_settings.view_transform = 'Standard'
for nm, d in (('a', Vector((1, -1, .7))), ('b', Vector((1, 0, 0))), ('c', Vector((0, 0, 1)))):
    d = d.normalized(); cam.location = c + d * r * 4
    cam.rotation_euler = (0, 0, 0) if nm == 'c' else (-d).to_track_quat('-Z', 'Y').to_euler()
    cd.ortho_scale = r * 2 if nm == 'a' else max(hi - lo) * 1.05
    sc.render.filepath = out + '_' + nm + '.png'; bpy.ops.render.render(write_still=True)

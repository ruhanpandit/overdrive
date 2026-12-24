"""Blender half of `npm run assets`. Reads assets-raw/ (never writes to it) and exports plain GLBs.

blender -b --factory-startup --disable-autoexec -P tools/convert_assets.py -- <assets-raw> <out dir>

Every mesh leaves here in metres with materials renamed to the game's shared set (see models.ts).
Cars: nose at -Y in Blender, which the glTF exporter turns into +Z forward, +Y up.
"""
import bpy, bmesh, json, math, os, sys, traceback
from mathutils import Matrix, Vector

RAW, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
os.makedirs(OUT, exist_ok=True)
report = {}

def find(*names):
    """First existing file, by relative path or by name anywhere under assets-raw."""
    for n in names:
        p = os.path.join(RAW, n)
        if os.path.exists(p): return p
        for root, _, files in os.walk(RAW):
            if os.path.basename(n) in files: return os.path.join(root, os.path.basename(n))
    raise FileNotFoundError(names[0])

def open_file(path):
    bpy.ops.wm.open_mainfile(filepath=path, load_ui=False, use_scripts=False)

def material(name):
    return bpy.data.materials.get('od_' + name) or bpy.data.materials.new('od_' + name)

def baked(objs, remap, keep=None):
    """Joins evaluated copies of objs into one bmesh in world space, with materials remapped by name."""
    dg = bpy.context.evaluated_depsgraph_get()
    bm, names = bmesh.new(), []
    for o in objs:
        ev = o.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(ev, depsgraph=dg)
        slots = [m.name if m else '' for m in me.materials] or ['']
        me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0: me.flip_normals()
        first = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[first:]:
            target = remap(slots[min(f.material_index, len(slots) - 1)])
            if target not in names: names.append(target)
            f.material_index = names.index(target)
        bpy.data.meshes.remove(me)
    if keep:
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f)], context='FACES')
    return bm, names

def to_object(bm, names, name):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    for n in names: me.materials.append(material(n))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o

def bounds(bm):
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for v in bm.verts:
        for i in range(3):
            lo[i] = min(lo[i], v.co[i]); hi[i] = max(hi[i], v.co[i])
    return lo, hi

def tidy(bm, dissolve=0.0):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if dissolve:
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(dissolve), verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'})
    bmesh.ops.triangulate(bm, faces=bm.faces)

def reduce(o, target):
    n = len(o.data.polygons)
    if n <= target: return
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target / n
    bpy.context.view_layer.objects.active = o
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    o.modifiers.clear(); o.data = me

def export(objs, name):
    for o in bpy.context.scene.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    objs = [o for o in objs if o.type == 'MESH']
    for o in objs:
        for m in o.data.materials: m.name = m.name.replace('od_', '')
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', use_selection=True, export_yup=True,
                              export_apply=False, export_animations=False, export_cameras=False, export_lights=False, export_texcoords=False)
    report[name] = {'triangles': sum(len(o.data.polygons) for o in objs), 'materials': sorted({m.name for o in objs for m in o.data.materials})}
    print('EXPORTED', name, report[name])

# --- Cars ------------------------------------------------------------------------------------------

CARS = {
    'zenra': dict(files=['MONCH Asset Archive/ZENRAoverdrive.blend', 'Overdrive/Zenra/ZENRA.blend'], body=['Cube'], wheels=['Circle'], length=4.6, map={
        'Material': 'body', 'Material.001': 'taillight', 'Material.002': 'glass', 'Material.003': 'neonCyan', 'Material.005': 'neonMagenta',
        'Material.007': 'neonCyan', 'Material.004': 'tyre', 'Material.006': 'neonCyan', 'Material.008': 'neonMagenta', 'Material.009': 'neonCyan'}),
    'quinque': dict(files=['MONCH Asset Archive/QUINQUE.blend'], body=['Cube'], wheels=['Circle'], length=4.85, map={
        'main color': 'body', 'window': 'glass', 'grey area': 'trim', 'wing/sidelines': 'panel', 'tailights': 'taillight', 'lens': 'glass', 'lights': 'neonCyan',
        'secondary taillights': 'amber', 'secondary colors': 'panel', 'mirrors': 'panel', 'stripes': 'neonMagenta', 'Material.009': 'tyre', 'Material.010': 'amber'}),
    # Plane.001 and Plane.003 are the nose and tail badges. They are left out on purpose.
    'retura': dict(files=['MONCH Asset Archive/RETURA-Eoverdrive-FIXED (1).blend', 'Overdrive/Retura/RETURA-E.blend'], body=['Cube'], wheels=['Circle'], length=4.5, map={
        'primary': 'body', 'tail lights': 'taillight', 'headlights': 'neonCyan', 'all black': 'panel', 'glass': 'glass', 'filler': 'neonMagenta', 'Exhaust': 'rim', 'grill': 'trim',
        'Material.002': 'headlight', 'Material.004': 'trim', 'secondary color': 'panel', 'tire': 'tyre', 'rims': 'rim', 'writing': 'amber'}),
    # Modelled nose at +Y, with no wheels: the game adds procedural ones at these arches.
    'goliath': dict(files=['Overdrive/Goliath/GOLIATH.blend'], body=['Cube'], wheels=[], length=4.95, flip=True, ride=0.28, hubs=(0.93, 0.44, 1.6), map={'Material': 'body', 'Material.001': 'panel'}),
}

def car(name, c):
    open_file(find(*c['files']))
    scene = bpy.context.scene
    pick = lambda names: [scene.objects[n] for n in names if n in scene.objects]
    used = set()
    def remap(n):
        used.add(n)
        return c['map'].get(n, 'trim')
    body, names = baked(pick(c['body']), remap)
    if c.get('flip'): body.transform(Matrix.Rotation(math.pi, 4, 'Z'))
    wheels = {}
    for ob in pick(c['wheels']):
        # Mirrored wheel sets are one mesh. Split them by quadrant.
        whole, wn = baked([ob], remap)
        lo, hi = bounds(whole); whole.free()
        mid = (lo + hi) / 2
        for key, sx, sy in (('wheel_FL', 1, -1), ('wheel_FR', -1, -1), ('wheel_RL', 1, 1), ('wheel_RR', -1, 1)):
            w, wn = baked([ob], remap, lambda f, sx=sx, sy=sy: f.calc_center_median().x * sx > 0 and (f.calc_center_median().y - mid.y) * sy > 0)
            if len(w.faces): wheels[key] = (w, wn)
    lo, hi = bounds(body)
    s = c['length'] / (hi.y - lo.y)
    ground = min([bounds(w)[0].z for w, _ in wheels.values()] or [lo.z])
    m = Matrix.Scale(s, 4) @ Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -ground + c.get('ride', 0) / s)))
    body.transform(m); tidy(body)
    out = [to_object(body, names, 'body')]
    info = {}
    for key, (w, wn) in wheels.items():
        w.transform(m); tidy(w)
        a, b = bounds(w); hub = (a + b) / 2; radius = (b.z - a.z) / 2
        w.transform(Matrix.Translation(-hub))
        # Spokes share the tyre's material in the source. Give the inner face its own.
        if 'tyre' in wn and 'rim' not in wn:
            wn = wn + ['rim']; side = 1 if hub.x > 0 else -1
            for f in w.faces:
                q = f.calc_center_median()
                if wn[f.material_index] == 'tyre' and math.hypot(q.y, q.z) < radius * 0.72 and q.x * side > -0.1: f.material_index = len(wn) - 1
        o = to_object(w, wn, key); o.location = hub
        out.append(o); info[key] = {'hub': [round(v, 3) for v in hub], 'radius': round(radius, 3)}
    if name == 'goliath':
        goliath_glass(out[0]); out.append(goliath_lights(out[0]))
    if 'hubs' in c:
        # Empty nodes: the game hangs a procedural wheel on each one.
        x, z, y = c['hubs']
        for key, sx, sy in (('wheel_FL', 1, -1), ('wheel_FR', -1, -1), ('wheel_RL', 1, 1), ('wheel_RR', -1, 1)):
            e = bpy.data.objects.new(key, None); e.location = (sx * x, sy * y, z)
            scene.collection.objects.link(e); out.append(e)
    bpy.context.view_layer.update()
    export(out, 'car_' + name)
    lo2 = [round(v, 2) for v in (Vector(out[0].bound_box[0]))]; hi2 = [round(v, 2) for v in (Vector(out[0].bound_box[6]))]
    report['car_' + name].update(source=os.path.relpath(bpy.data.filepath, RAW), wheels=info, min=lo2, max=hi2, unmapped=sorted(u for u in used if u not in c['map']))

def goliath_glass(body):
    """The source paints the whole cab in one material. These are its window panes, picked by position and slope."""
    me = body.data
    me.materials.append(material('glass'))
    for f in me.polygons:
        n, q = f.normal, f.center
        side = abs(n.x) > 0.9 and abs(q.x) > 0.9 and -1 < q.y < 0.6
        if q.z > 1.3 and (side or n.y < -0.5 or n.y > 0.9): f.material_index = len(me.materials) - 1

def goliath_lights(body):
    """The source is bare bodywork, so add the light strips the other cars have, fitted to its own bounds."""
    lo = Vector((min(v.co[i] for v in body.data.vertices) for i in range(3))); hi = Vector((max(v.co[i] for v in body.data.vertices) for i in range(3)))
    bm, names = bmesh.new(), ['neonCyan', 'neonMagenta', 'taillight', 'headlight']
    def bar(x, y, z, w, d, h, mat):
        r = bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(w, d, h), verts=r['verts']); bmesh.ops.translate(bm, vec=(x, y, z), verts=r['verts'])
        for f in {f for v in r['verts'] for f in v.link_faces}: f.material_index = names.index(mat)
    ray = lambda o, d: body.ray_cast(Vector(o), Vector(d))
    z = lo.z + (hi.z - lo.z) * 0.47
    front = ray((0, lo.y - 1, z), (0, 1, 0)); back = ray((0, hi.y + 1, z), (0, -1, 0))
    if front[0]: bar(0, front[1].y, z, hi.x * 1.5, 0.05, 0.05, 'neonCyan')
    if back[0]: bar(0, back[1].y, z, hi.x * 1.6, 0.05, 0.07, 'taillight')
    for sx in (-1, 1):
        if front[0]: bar(sx * hi.x * 0.72, front[1].y, z - 0.12, hi.x * 0.4, 0.06, 0.08, 'headlight')
        for i in range(14):
            y = lo.y + (hi.y - lo.y) * (i + 0.5) / 14
            hit = ray((sx * 3, y, z + 0.02), (-sx, 0, 0))
            if hit[0] and abs(hit[1].x) > hi.x * 0.8 and 1 < i < 12: bar(hit[1].x, y, z + 0.02, 0.03, (hi.y - lo.y) / 14, 0.035, 'neonMagenta')
    return to_object(bm, names, 'lights')

# --- Buildings and props ---------------------------------------------------------------------------

def city_material(n):
    if n.startswith('Window 2'): return 'windowBlue'
    if n.startswith('Window1') or n == 'Window.002': return 'windowPink'
    return 'wall'

def square_up(bm):
    """Turns a building so its largest upright faces line up with the axes."""
    votes = {}
    for f in bm.faces:
        if abs(f.normal.z) < 0.2:
            a = round(math.degrees(math.atan2(f.normal.y, f.normal.x)) % 90)
            votes[a % 90] = votes.get(a % 90, 0) + f.calc_area()
    if votes: bm.transform(Matrix.Rotation(-math.radians(max(votes, key=votes.get)), 4, 'Z'))

# Object and footprint of one clean copy of each building in the large map file.
CITY = [
    ('tower', 'Plane.007', (32.4, 47.2, 40.8, 55.7), 12000), ('slab', 'Plane.008', (-68.1, -69.1, -61.2, -60.2), 7000),
    ('block', 'Plane.006', (16.5, 55.0, 24.9, 63.3), 7000), ('steps', 'Plane.007', (24.0, 42.4, 30.9, 51.3), 7000),
    ('chevron', 'Plane.008', (-56.4, -32.5, -43.5, -19.6), 400), ('round', 'Plane.006', (10.3, 40.3, 22.5, 52.5), 1600),
]

def city():
    open_file(find('Overdrive/Overdrive Map Prototype/overdrivemap244.blend'))
    for name, ob, (x0, y0, x1, y1), target in CITY:
        def inside(f):
            return all(x0 <= v.co.x <= x1 and y0 <= v.co.y <= y1 and v.co.z > 0.125 for v in f.verts)
        bm, names = baked([bpy.context.scene.objects[ob]], city_material, inside)
        before = sum(len(f.verts) - 2 for f in bm.faces)
        square_up(bm)
        lo, hi = bounds(bm)
        bm.transform(Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))))
        tidy(bm, 20)
        o = to_object(bm, names, name)
        reduce(o, target)
        export([o], 'city_' + name)
        report['city_' + name].update(source_triangles=before, size=[round(v, 2) for v in hi - lo])

def prop(name, files, objects, mapping, height, target, dissolve=2):
    open_file(find(*files))
    bm, names = baked([bpy.context.scene.objects[o] for o in objects], lambda n: mapping.get(n, 'wall'))
    lo, hi = bounds(bm)
    bm.transform(Matrix.Scale(height / (hi.z - lo.z), 4) @ Matrix.Translation(Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))))
    tidy(bm, dissolve)
    o = to_object(bm, names, name)
    reduce(o, target)
    export([o], 'prop_' + name)

def layout():
    """Centreline of the original circuit, straight from the curve the road was built on."""
    open_file(find('MONCH Asset Archive/overdrivemap244.blend', 'overdrivemap244.blend'))
    o = bpy.context.scene.objects['Main Curve']
    p = o.data.splines[0].bezier_points
    M, pts = o.matrix_world, []
    for i in range(len(p) - 1):
        a, b = p[i], p[i + 1]
        c = [M @ a.co, M @ a.handle_right, M @ b.handle_left, M @ b.co]
        for k in range(24):
            t = k / 24; u = 1 - t
            v = c[0] * u ** 3 + c[1] * 3 * u * u * t + c[2] * 3 * u * t * t + c[3] * t ** 3
            pts.append([round(v.x, 4), round(v.y, 4)])
    json.dump({'source': 'overdrivemap244.blend / Main Curve', 'points': pts}, open(os.path.join(OUT, 'layout.json'), 'w'))

jobs = [(n, lambda n=n, c=c: car(n, c)) for n, c in CARS.items()] + [
    ('city', city),
    ('spire', lambda: prop('spire', ['MONCH Asset Archive/towerfergam.blend'], ['Cube'], {'Material.001': 'windowBlue', 'Material.002': 'windowPink'}, 24.7, 1600)),
    ('barrier', lambda: prop('barrier', ['barrier_1.blend'], ['Cube'], {'Material': 'white', 'Material.002': 'taillight', 'Material.003': 'body', 'Material.004': 'orange'}, 1.3, 700)),
    ('laserfence', lambda: prop('laserfence', ['laserfence.blend'], ['Cube'], {'Material.001': 'amber', 'Material.002': 'white'}, 3.2, 900)),
    ('layout', layout),
]
for name, job in jobs:
    try: job()
    except Exception:
        traceback.print_exc()
        report[name] = {'error': traceback.format_exc(limit=1)}
json.dump(report, open(os.path.join(OUT, 'report.json'), 'w'), indent=1)

# The army's tank, from a photo scan: "The M47 Patton" by GM3Dscan (CC BY 4.0, sketchfab.com/3d-models/the-m47-patton-3afd8e654079411abe0b8a51a2364014),
# scanned from the ground, so its roof and engine deck are full of holes. Here it is made level and life size, cut into what moves (turret, gun, fourteen
# wheels), its holes closed from inside with a roof, hatches and an engine deck, the real army's markings painted out.
#   blender -b --python scripts/army/tank.py -- in.glb rust.jpg out.glb
import bpy, bmesh, sys, math, numpy as np
from mathutils import Vector, Matrix
src, rust, out = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
K, YC, Z0 = 2.14, 4.155, -0.755   # metres to a unit; the middle of the hull; the ground
M = [o for o in bpy.data.objects if o.type == 'MESH']
for o in M: o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
bpy.context.view_layer.objects.active = M[0]
for o in M: o.select_set(True)
bpy.ops.object.join(); tank = bpy.context.view_layer.objects.active
for o in list(bpy.data.objects):
    if o is not tank: bpy.data.objects.remove(o)
me = tank.data; n = len(me.vertices); P = np.empty(n * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
low = P[(P[:, 2] < -0.1)]; XC = (np.percentile(low[:, 0], 0.5) + np.percentile(low[:, 0], 99.5)) / 2; print('XC', XC, 'half', (np.percentile(low[:, 0], 99.5) - np.percentile(low[:, 0], 0.5)) / 2 * K)
# --- the markings: paint much lighter than what is round it, filled from round about
img = [i for i in bpy.data.images if i.size[0]][0]
mat0 = me.materials[0]
for l in mat0.node_tree.links:
    if l.from_node.type == 'TEX_IMAGE' and l.from_socket.name == 'Color' and (l.to_node.type == 'MIX' or l.to_socket.name == 'Base Color'): img = l.from_node.image
W, H = img.size; px = np.empty(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(H, W, 4)
def blur(a, r):
    k = np.ones(2 * r + 1) / (2 * r + 1)
    for _ in range(2):
        for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, mode='edge'), k, 'valid'), ax, a)
    return a
L = px[..., :3].mean(-1); base = blur(L, 18)
# (only where they are painted: both sides of the turret and of the hull, and the bow)
SPOTS = [(3.36, 3.58, .14, .35), (3.84, 4.02, .09, .25), (3.40, 3.70, -.13, -.03), (4.0, 4.36, -.13, -.02)]; zone = np.zeros((H, W), bool); uvs = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uvs); uvs = uvs.reshape(-1, 2)
for f in me.polygons:
    c = P[list(f.vertices)].mean(0); bow = c[1] < 3.1 and abs(c[0] - XC) < 0.2 and c[2] < 0.15
    if bow or abs(c[0] - XC) > 0.2 and any(a < c[1] < b and d < c[2] < e for a, b, d, e in SPOTS):
        q = uvs[list(f.loop_indices)]; x0, y0 = q.min(0); x1, y1 = q.max(0); zone[int(y0 * H) - 1:int(y1 * H) + 2, int(x0 * W) - 1:int(x1 * W) + 2] = True
mask = (zone & (L - base > 0.06)) | ((px[..., 0] - px[..., 2] > 0.2) & (L > 0.5)); mask = blur(mask.astype(float), 2) > 0.04; keep = (~mask).astype(float); w = blur(keep, 9) + 1e-4
for c in range(3): f = blur(px[..., c] * keep, 9) / w; px[..., c] = np.where(mask, f, px[..., c])
# (the sky lies blue on everything that faces up: most of it taken off, and all of it a deeper olive)
g = px[..., :3].mean(-1, keepdims=True); px[..., :3] = np.clip((px[..., :3] * 0.45 + g * 0.55) * np.array([0.70, 0.75, 0.50]) * 0.80, 0, 1)
new = bpy.data.images.new('tank', W, H); new.pixels.foreach_set(px.ravel()); new.pack(); print('markings', mask.mean())
def material(name, im, rough, metal):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; m.use_backface_culling = False; return m
scan = material('scan', new, 0.78, 0.15); me.materials.clear(); me.materials.append(scan)
for a in list(me.color_attributes): me.color_attributes.remove(a)
# --- what each face belongs to
ROAD = [3.225, 3.585, 3.93, 4.285, 4.6325, 4.9825]; WH = [(y, -0.5625, 0.147) for y in ROAD] + [(2.97, -0.37, 0.135)]
RING = (3.885, 0.05); GUN = (3.23, 0.22)
x, y, z = P[:, 0] - XC, P[:, 1], P[:, 2]
part = np.zeros(n, int); tur = z > np.where(y < 4.7, 0.055, 0.092); part[tur] = 1; part[tur & ((y < 3.13) | ((y < 3.29) & (z > 0.325)))] = 2
for s in (0, 1):
    for i, (wy, wz, r) in enumerate(WH): part[(part == 0) & (np.hypot(y - wy, z - wz) < r) & ((x if s else -x) > 0.5)] = 3 + s * 7 + i
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); mi = bm.faces.layers.int.new('part')
for f in bm.faces: q = [part[v.index] for v in f.verts]; f[mi] = max(q) if min(q) == max(q) or max(q) < 3 else 0
bm.to_mesh(me); bm.free()
def toGame(p): return Vector(((p[0] - XC) * K, (p[1] - YC) * K, (p[2] - Z0) * K))
NAMES = ['hull', 'turret', 'gun'] + [f'w{"LR"[s]}{i}' for s in (0, 1) for i in range(7)]
PIV = [Vector((0, 0, 0)), toGame((XC, *RING)), toGame((XC, *GUN))] + [toGame((XC + (1 if s else -1) * 0.67, wy, wz)) for s in (0, 1) for wy, wz, r in WH]
KEEP = [0.34, 0.42, 0.45] + [0.4] * 14; tilt = math.radians(12.2); objs = []
at = np.array([p.value for p in me.attributes['part'].data])
for k, name in enumerate(NAMES):
    m = me.copy(); b = bmesh.new(); b.from_mesh(m); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[f for f in b.faces if at[f.index] != k], context='FACES'); b.to_mesh(m); b.free()
    m.transform(Matrix.Translation(-PIV[k]) @ Matrix.Scale(K, 4) @ Matrix.Translation((-XC, -YC, -Z0)))
    if name == 'gun': m.transform(Matrix.Rotation(tilt, 4, 'X'))     # (it was scanned pointing up)
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); o.location = PIV[k]; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = KEEP[k]; objs.append(o)
bpy.data.objects.remove(tank)
# --- what closes the holes
# (painted steel in the very green of the scan: a photograph's wear and nothing of its colour)
ri = bpy.data.images.load(rust); ri.scale(512, 512); rp = np.empty(512 * 512 * 4, np.float32); ri.pixels.foreach_get(rp); rp = rp.reshape(-1, 4); lum = rp[:, :3].mean(-1, keepdims=True); wear = np.clip((rp[:, 0:1] - rp[:, 1:2]) * 5, 0, 1); g = px[..., :3][px[..., :3].mean(-1) > 0.16].mean(0)
rp[:, :3] = np.clip(g * (0.62 + 0.38 * lum / lum.mean()) * (1 - wear * 0.45) + wear * 0.45 * np.array([0.25, 0.14, 0.08]), 0, 1); steel = bpy.data.images.new('steel', 512, 512); steel.pixels.foreach_set(rp.ravel()); steel.pack(); print('green', g)
fill = material('steel', steel, 0.78, 0.15); dark = bpy.data.materials.new('dark'); dark.use_nodes = True; db = dark.node_tree.nodes['Principled BSDF']; db.inputs['Base Color'].default_value = (0.012, 0.012, 0.01, 1); db.inputs['Roughness'].default_value = 0.85
def solid(build, parent, mt, bevel=0.012):
    b = bmesh.new(); build(b); m = bpy.data.meshes.new('fill'); uv = b.loops.layers.uv.new('UVMap')
    b.normal_update()
    for f in b.faces:
        a = max(range(3), key=lambda i: abs(f.normal[i])); i, j = [(1, 2), (0, 2), (0, 1)][a]
        for l in f.loops: l[uv].uv = (l.vert.co[i] * 0.42, l.vert.co[j] * 0.42)
    b.to_mesh(m); b.free(); m.materials.append(mt); o = bpy.data.objects.new('fill', m); bpy.context.scene.collection.objects.link(o)
    if bevel: v = o.modifiers.new('b', 'BEVEL'); v.width = bevel; v.segments = 2; v.limit_method = 'ANGLE'
    parent.append(o); return o
def box(w, l, h, c, rx=0, ry=0, rz=0): return lambda b: bmesh.ops.create_cube(b, size=1, matrix=Matrix.Translation(c) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Diagonal((w, l, h, 1)))
def rod(r, h, c, r2=None, seg=28, rx=0): return lambda b: bmesh.ops.create_cone(b, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=Matrix.Translation(c) @ Matrix.Rotation(rx, 4, 'X'))
hullF, turF, gunF = [], [], []; Gy = lambda yy: (yy - YC) * K; Gz = lambda zz: (zz - Z0) * K
top = Gz(-0.03)
solid(box(2.1, Gy(5.58) - Gy(4.5), 0.5, (0, (Gy(5.58) + Gy(4.5)) / 2, top - 0.25)), hullF, fill); solid(box(2.1, 0.5, 1.0, (0, Gy(5.5), top - 0.68), 0.35), hullF, fill); solid(box(2.0, 5.4, 0.9, (0, 0.1, 0.95)), hullF, fill, 0); solid(box(2.0, 1.15, 0.05, (0, -2.52, 1.36), 0.5), hullF, fill); solid(box(2.0, 0.9, 0.05, (0, -2.72, 0.86), -0.75), hullF, fill)
for s in (-1, 1):
    solid(box(0.62, Gy(5.62) - Gy(4.55), 0.05, (s * 1.36, (Gy(5.62) + Gy(4.55)) / 2, Gz(-0.145))), hullF, fill)
    for j in range(3):   # the engine's grilles: a dark well, slats over it, a frame
        yy = Gy(4.72) + j * 0.58; solid(box(0.86, 0.5, 0.03, (s * 0.5, yy, top + 0.008)), hullF, dark, 0)
        for q in range(7): solid(box(0.84, 0.035, 0.035, (s * 0.5, yy - 0.21 + q * 0.07, top + 0.03), 0.6), hullF, fill, 0)
        for e in (-1, 1): solid(box(0.92, 0.04, 0.05, (s * 0.5, yy + e * 0.265, top + 0.03)), hullF, fill); solid(box(0.04, 0.56, 0.05, (s * 0.5 + e * 0.45, yy, top + 0.03)), hullF, fill)
solid(rod(0.09, 0.9, (0.0, Gy(5.56), top - 0.1), rx=math.pi / 2), hullF, fill); solid(rod(1.02, 0.14, (0, Gy(RING[0]), Gz(0.035)), seg=48), hullF, fill)
# the turret's roof: sections along it, just inside the scan, so that it shows only where there is a hole
SEC = [(3.17, .13, .29), (3.35, .28, .385), (3.6, .385, .47), (3.85, .43, .51), (4.1, .44, .52), (4.4, .41, .505), (4.65, .36, .455), (4.9, .30, .42), (5.14, .285, .40)]
def dome(b):
    rings = []
    for yy, hw, zt in SEC:
        r = []
        for q in range(25): a = math.pi * q / 24; c, s = math.cos(a), math.sin(a); r.append(b.verts.new((math.copysign(abs(c) ** 0.72, c) * hw * K, Gy(yy) - PIV[1].y, (0.075 + (zt - 0.075) * s ** 0.62) * K - 0.05 * K)))
        rings.append(r)
    for A, B in zip(rings, rings[1:]):
        for q in range(24): b.faces.new((A[q], A[q + 1], B[q + 1], B[q]))
    for r in (rings[0], rings[-1]): b.faces.new(r if r is rings[-1] else r[::-1])
solid(dome, turF, fill, 0)
for o in turF: o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
T = lambda xx, yy, zz: (xx * K, Gy(yy) - PIV[1].y, (zz - 0.05) * K)
solid(rod(0.40, 0.17, T(0.17, 4.12, 0.515), 0.37), turF, fill); solid(rod(0.31, 0.06, T(0.17, 4.12, 0.57), 0.29), turF, fill); solid(rod(0.30, 0.07, T(-0.17, 3.98, 0.505), 0.28), turF, fill)
for q in range(6): a = q / 6 * 6.283 + 0.4; solid(box(0.13, 0.05, 0.06, (0.17 * K + math.cos(a) * 0.35, Gy(4.12) - PIV[1].y + math.sin(a) * 0.35, (0.515 - 0.05) * K + 0.1), rz=a + 1.57), turF, dark, 0)
solid(box(0.34, 0.05, 0.03, T(-0.17, 3.98, 0.535)), turF, fill); solid(rod(0.13, 0.10, T(0, 4.55, 0.49), 0.11), turF, fill)
solid(box(1.15, 0.42, 0.42, T(0, 5.2, 0.28)), turF, fill)
# a heavy machine gun on the commander's ring
solid(box(0.07, 0.5, 0.09, T(0.17, 3.95, 0.69)), turF, dark); solid(rod(0.016, 1.1, T(0.17, 3.55, 0.70), rx=math.pi / 2, seg=12), turF, dark, 0); solid(rod(0.022, 0.24, T(0.17, 3.98, 0.64), seg=10), turF, dark, 0); solid(box(0.16, 0.2, 0.17, T(0.23, 3.93, 0.675)), turF, fill)
solid(rod(0.007, 2.3, T(-0.3, 4.95, 0.95), 0.003, seg=6), turF, dark, 0)
solid(rod(0.30, 0.62, (0, 0.12, 0.0), seg=24), gunF, fill); gl = 0
# --- put together
dg = bpy.context.evaluated_depsgraph_get(); res = []
def real(o):
    dg.update(); return bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
done = []
for o in objs:
    add = {'hull': hullF, 'turret': turF, 'gun': gunF}.get(o.name, []); ms = [real(o)] + [real(a) for a in add]
    if o.name[0] == 'w':   # (a dark back to each wheel, and a rim: nothing to be seen through it)
        r = WH[int(o.name[2])][2] * K; side = -1 if o.name[1] == 'L' else 1; h = solid(lambda b: bmesh.ops.create_cone(b, cap_ends=True, segments=28, radius1=r * 0.99, radius2=r * 0.99, depth=0.34, matrix=Matrix.Translation((-side * 0.08, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')), [], dark, 0); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); ms.append(real(h))
    tmp = [bpy.data.objects.new('t', m) for m in ms]
    for t in tmp: bpy.context.scene.collection.objects.link(t)
    bpy.ops.object.select_all(action='DESELECT')
    for t in tmp: t.select_set(True)
    bpy.context.view_layer.objects.active = tmp[0]; bpy.ops.object.join(); j = bpy.context.view_layer.objects.active; done.append((o.name, j, o.location.copy()))
for o in list(bpy.data.objects):
    if o not in [d[1] for d in done]: bpy.data.objects.remove(o)
for name, j, loc in done: j.name = name; j.location = loc; print('PART', name, len(j.data.polygons), [round(v, 3) for v in (loc.x, loc.z, -loc.y)], [round(v, 2) for v in j.dimensions])
# (each piece hangs from a point of its own: packing the file moves the mesh, never the point it turns about)
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    e = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(e); n = o.name; o.name = 'm_' + n; e.name = n; e.matrix_world = o.matrix_world.copy(); o.parent = e; o.matrix_parent_inverse = Matrix(); o.matrix_basis = Matrix()
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_image_quality=86, export_yup=True, export_apply=True, export_vertex_color='NONE')

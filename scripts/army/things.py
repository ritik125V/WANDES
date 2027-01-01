# The rest of what the army has standing about, made ready for the game: two lorries, the 40 mm gun (cut into carriage, mount and barrel) and the small things.
#   "Military Truck 1/2 Ton" by Arion Digital, "Ural 4320" by Brout, "Mobile Anti Aircraft Gun 40mm" by artfletch (all CC BY 4.0, Sketchfab); crates, drums and so on: Poly Haven, CC0.
#   blender -b --python scripts/army/things.py -- lorry|covered|flak|things <in.glb, or the folder of Poly Haven models> out.glb
import bpy, bmesh, sys, math, os, numpy as np
from mathutils import Vector, Matrix
what, src, out = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
def joined(name, M):
    for o in M: o.data = o.data.copy(); o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
    bpy.ops.object.select_all(action='DESELECT')
    for o in M: o.select_set(True)
    bpy.context.view_layer.objects.active = M[0]
    if len(M) > 1: bpy.ops.object.join()
    M[0].name = name; return M[0]
def load(f): old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); bpy.context.view_layer.update(); new = [o for o in bpy.data.objects if o not in old]; M = [o for o in new if o.type == 'MESH']; return M, [o for o in new if o.type != 'MESH']
def drop(L):
    for o in L: bpy.data.objects.remove(o)
def thin(o, ratio):
    if ratio >= 1: return
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='d')
def bounds(o): P = np.array([v.co for v in o.data.vertices]); return P, P.min(0), P.max(0)
def small(most):
    for i in bpy.data.images:
        if max(i.size) > most: i.scale(most, most)
        if i.size[0]: i.pack()
def paint(fn):
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        for l in m.node_tree.links:
            if l.to_socket.name == 'Base Color' and l.from_node.type == 'TEX_IMAGE':
                i = l.from_node.image; n = i.size[0] * i.size[1] * 4; p = np.empty(n, np.float32); i.pixels.foreach_get(p); p = p.reshape(-1, 4); fn(p, i.size); i.pixels.foreach_set(p.ravel()); i.update(); i.pack()
if what in ('lorry', 'covered'):
    M, rest = load(src); o = joined(what, M); drop(rest); P, lo, hi = bounds(o); k = (6.7 if what == 'lorry' else 7.4) / (hi[1] - lo[1]); o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    if what == 'lorry':
        def unmark(p, size):   # (its stars and numbers: white paint on green, put back to the green round about)
            W, H = size; q = p.reshape(H, W, 4); L = q[..., :3].mean(-1); d = q[..., :3].max(-1) - q[..., :3].min(-1); green = (q[..., 1] - q[..., 2] > 0.06) & (L > 0.12)
            if green.mean() < 0.15: return
            k = np.ones(41) / 41; bl = lambda a: np.apply_along_axis(lambda v: np.convolve(np.pad(v, 20, mode='edge'), k, 'valid'), 0, np.apply_along_axis(lambda v: np.convolve(np.pad(v, 20, mode='edge'), k, 'valid'), 1, a))
            near = bl(green.astype(float)); mask = (L > 0.5) & (d < 0.16) & (near > 0.3); k3 = np.ones(5) / 5; mask = np.apply_along_axis(lambda v: np.convolve(v, k3, 'same'), 0, np.apply_along_axis(lambda v: np.convolve(v, k3, 'same'), 1, mask.astype(float))) > 0.1; w = bl(green.astype(float)) + 1e-4; print('unmarked', mask.mean())
            for c in range(3): q[..., c] = np.where(mask, bl(q[..., c] * green) / w, q[..., c])
        paint(unmark)
    small(1024)
elif what == 'flak':
    M, rest = load(src); o = joined('all', M); drop(rest); K = 36.0; me = o.data; n = len(me.vertices); P = np.empty(n * 3); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3); x, y, z = P.T; part = np.zeros(n, int); AX = 0.0118
    part[(z > -0.0096) & (y > -0.0155) & (y < 0.0345)] = 1; part[(z > 0.0062) & (np.abs(x - 0.0005) < 0.0072) & (y > -0.0035)] = 2; part[(z > 0.0092) & (y > 0.0345) & (y < 0.1)] = 2
    gone = ((z > -0.0088) & (y > -0.031) & (y < -0.0155)) | ((y > 0.0345) & (y < 0.0535) & (z > -0.0112) & (z <= 0.0092)) | (y < -0.0585); part[gone] = 9
    lay = me.attributes.new('part', 'INT', 'FACE'); f0 = np.array([part[p.vertices[0]] for p in me.polygons]); lay.data.foreach_set('value', f0); ground = z.min(); piv = [Vector((0, AX, ground)), Vector((0, AX, ground)), Vector((0, 0.0104, 0.0118))]; made = []
    for i, name in enumerate(['carriage', 'mount', 'barrel']):
        m = me.copy(); b = bmesh.new(); b.from_mesh(m); l = b.faces.layers.int['part']; bmesh.ops.delete(b, geom=[f for f in b.faces if f[l] != i], context='FACES'); bmesh.ops.remove_doubles(b, verts=b.verts, dist=2e-5); b.to_mesh(m); b.free(); m.transform(Matrix.Scale(K, 4) @ Matrix.Translation(-piv[i])); q = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(q); thin(q, [0.05, 0.07, 0.12][i]); q.location = (0, 0, 0) if i < 2 else (piv[2] - piv[0]) * K; print('PART', name, len(q.data.polygons), q.location[:], q.dimensions[:]); made.append(q)
    bpy.data.objects.remove(o)
    for q in made: q.matrix_world = Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Translation(q.location)   # (its barrel the way the game faces)
    def olive(p, s):
        L = p[:, :3].mean(-1, keepdims=True); sand = np.clip((p[:, 0:1] - p[:, 2:3]) * 6, 0, 1); p[:, :3] = L * np.array([1.0, 1.0, 0.98]) * (1 - sand) + sand * (p[:, :3] * 0.35 + L * 0.65) * np.array([0.66, 0.72, 0.50])
    paint(olive)   # (desert sand, painted over in the army's olive)
    small(1024)
else:
    MOST = { 'overhead_crane': 9000 }
    for name in sorted(os.listdir(src)):
        d = os.path.join(src, name); g = [os.path.join(r, f) for r, _, fs in os.walk(d) for f in fs if f.endswith('.gltf')] if os.path.isdir(d) else []
        if not g or name in ('overhead_crane', 'metal_office_desk', 'tool_cart'): continue
        M, rest = load(g[0]); o = joined(name, M); drop(rest); P, lo, hi = bounds(o); o.data.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))); n = len(o.data.polygons); thin(o, 2200 / n); print('THING', name, n, len(o.data.polygons), [round(float(v), 2) for v in hi - lo])
    for m in bpy.data.materials:   # (only what the game draws with: colour, relief, roughness)
        for l in list(m.node_tree.links) if m.use_nodes else []:
            if l.to_socket.name.startswith('Specular') or l.to_socket.name in ('IOR', 'Weight'): m.node_tree.links.remove(l)
    small(512)
for m in bpy.data.meshes: m.color_attributes and [m.color_attributes.remove(a) for a in list(m.color_attributes)]
# (each piece hangs from a point of its own: packing the file moves the mesh, never the point it turns about)
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    e = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(e); n = o.name; o.name = 'm_' + n; e.name = n; e.matrix_world = o.matrix_world.copy(); o.parent = e; o.matrix_parent_inverse = Matrix(); o.matrix_basis = Matrix()
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_image_quality=84, export_yup=True, export_apply=True, export_vertex_color='NONE')

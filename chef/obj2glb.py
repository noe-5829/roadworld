#!/usr/bin/env python3
"""OBJ+MTL (couleurs Kd uniquement) -> GLB. Usage: obj2glb.py dossier_obj dossier_sortie"""
import sys, os, json, struct, glob
def conv(obj, out):
    mtl = {}; cur = None
    for l in open(obj[:-4] + '.mtl'):
        t = l.split()
        if not t: continue
        if t[0] == 'newmtl': cur = t[1]; mtl[cur] = {'c': [.8, .8, .8], 'd': 1.0}
        elif t[0] == 'Kd' and cur: mtl[cur]['c'] = [float(x) for x in t[1:4]]
        elif t[0] == 'd' and cur: mtl[cur]['d'] = float(t[1])
    V, N = [], []; groups = {}; m = None
    for l in open(obj):
        t = l.split()
        if not t: continue
        if t[0] == 'v': V.append([float(x) for x in t[1:4]])
        elif t[0] == 'vn': N.append([float(x) for x in t[1:4]])
        elif t[0] == 'usemtl': m = t[1]
        elif t[0] == 'f':
            idx = []
            for p in t[1:]:
                a = p.split('/'); idx.append((int(a[0]) - 1, int(a[2]) - 1 if len(a) > 2 and a[2] else -1))
            for i in range(1, len(idx) - 1):
                groups.setdefault(m, []).extend([idx[0], idx[i], idx[i + 1]])
    buf = bytearray(); views = []; acc = []; prims = []; mats = []
    def add(data):
        off = len(buf); buf.extend(data)
        while len(buf) % 4: buf.append(0)
        views.append({'buffer': 0, 'byteOffset': off, 'byteLength': len(data), 'target': 34962}); return len(views) - 1
    for name, tri in groups.items():
        pos = b''.join(struct.pack('<3f', *V[v]) for v, n in tri)
        nor = b''.join(struct.pack('<3f', *(N[n] if n >= 0 else [0, 1, 0])) for v, n in tri)
        xs = [V[v] for v, n in tri]
        mn = [min(p[i] for p in xs) for i in range(3)]; mx = [max(p[i] for p in xs) for i in range(3)]
        acc.append({'bufferView': add(pos), 'componentType': 5126, 'count': len(tri), 'type': 'VEC3', 'min': mn, 'max': mx})
        acc.append({'bufferView': add(nor), 'componentType': 5126, 'count': len(tri), 'type': 'VEC3'})
        c = mtl.get(name, {'c': [.8, .8, .8], 'd': 1})
        mat = {'name': str(name), 'pbrMetallicRoughness': {'baseColorFactor': c['c'] + [c['d']], 'metallicFactor': 0, 'roughnessFactor': .8}}
        if c['d'] < 1: mat['alphaMode'] = 'BLEND'
        mats.append(mat)
        prims.append({'attributes': {'POSITION': len(acc) - 2, 'NORMAL': len(acc) - 1}, 'material': len(mats) - 1})
    j = {'asset': {'version': '2.0', 'generator': 'chef/obj2glb.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}],
         'nodes': [{'mesh': 0, 'name': os.path.basename(obj)[:-4]}], 'meshes': [{'primitives': prims}], 'materials': mats,
         'accessors': acc, 'bufferViews': views, 'buffers': [{'byteLength': len(buf)}]}
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    glb = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf)
    open(out, 'wb').write(glb)
    return len(glb), [min(v[k] for v in V) for k in range(3)], [max(v[k] for v in V) for k in range(3)]
if __name__ == '__main__':
    src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
    for o in sorted(glob.glob(src + '/*.obj')):
        s, a, b = conv(o, os.path.join(dst, os.path.basename(o)[:-4] + '.glb'))
        print(os.path.basename(o), s // 1024, 'Ko', 'bbox', [round(x, 2) for x in a], [round(x, 2) for x in b])

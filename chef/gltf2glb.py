#!/usr/bin/env python3
"""glTF (données en base64 intégrées ou .bin voisin) -> GLB, animations conservées. Usage: gltf2glb.py dossier_gltf dossier_sortie"""
import sys, os, json, struct, glob, base64
def load(uri, base):
    if uri.startswith('data:'): return base64.b64decode(uri.split(',', 1)[1])
    return open(os.path.join(base, uri), 'rb').read()
def conv(path, out):
    base = os.path.dirname(path); j = json.load(open(path)); buf = bytearray()
    def add(data):
        off = len(buf); buf.extend(data)
        while len(buf) % 4: buf.append(0)
        return off
    offs = []
    for b in j.get('buffers', []): offs.append(add(load(b['uri'], base)) if 'uri' in b else 0)
    for v in j.get('bufferViews', []): v['byteOffset'] = v.get('byteOffset', 0) + offs[v['buffer']]; v['buffer'] = 0
    for im in j.get('images', []):
        if 'uri' in im:
            data = load(im['uri'], base); mime = im.get('mimeType') or ('image/png' if im['uri'].lower().endswith('png') or 'png' in im['uri'][:30] else 'image/jpeg')
            o = add(data); j['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': len(data)})
            im['bufferView'] = len(j['bufferViews']) - 1; im['mimeType'] = mime; del im['uri']
    j['buffers'] = [{'byteLength': len(buf)}]
    js = json.dumps(j, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    glb = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(buf)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf)
    open(out, 'wb').write(glb); return len(glb), len(j.get('animations', [])), [a['name'] for a in j.get('animations', [])][:40]
if __name__ == '__main__':
    src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
    for g in sorted(glob.glob(src + '/*.gltf')):
        s, n, names = conv(g, os.path.join(dst, os.path.basename(g)[:-5] + '.glb'))
        print(os.path.basename(g), s // 1024, 'Ko', n, 'animations')

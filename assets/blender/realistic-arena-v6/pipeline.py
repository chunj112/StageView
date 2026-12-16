
"""Shared coordinates, release paths, and GLB checks for the StageView export."""
import hashlib
import json
from pathlib import Path
import struct

from mathutils import Matrix, Vector


HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
EXPORT = ROOT / 'assets/export/stageview-3d06'
REVIEW = HERE.parent / 'realistic-arena-v5'
APPROVED = HERE / 'stageview-master-approved-v1.blend'
WORKING = APPROVED
APPROVED_SHA = '11e5c42b6af1eab7e86328eae42560929dc9fb6727efa1a2bcc4f1b5e546abb5'
BOOKING = '01 | Booking Overview'
CONCERT = '02 | Concert Interior'
VERSION = 'stageview-arena-v1'
ASSET_VERSION = '3D.06-v1'
TARGETS = {'stage_center': [0, 2.95, -27.5], 'led_center': [0, 5.85, -34.26]}
AXIS = Matrix.Rotation(-1.5707963267948966, 3, 'X')
COORDINATES = {
    'units': 'meters', 'up': '+Y', 'chairForward': '-Z',
    'blenderToGltf': ['x', 'z', '-y'], 'yawAxis': '+Y', 'angles': 'radians',
}
SEAT_ASSETS = {'floor': 'seat-floor', 'grandstand': 'seat-grandstand'}
GEOMETRY_TYPES = {'MESH', 'FONT', 'CURVE', 'SURFACE'}


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write_json(path, data, compact=False):
    options = {'separators': (',', ':')} if compact else {'indent': 2}
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(data, ensure_ascii=False, **options) + '\n', encoding='utf-8')
    temporary.replace(path)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def assert_locked():
    assert sha(APPROVED) == APPROVED_SHA


def to_web(point):
    x, y, z = point
    return [x, z, -y]


def to_blender(point):
    x, y, z = point
    return Vector((x, -z, y))


def point_bounds(points):
    return {'min': [min(p[i] for p in points) for i in range(3)],
            'max': [max(p[i] for p in points) for i in range(3)]}


def glb_document(path):
    raw = path.read_bytes()
    assert struct.unpack_from('<4sII', raw) == (b'glTF', 2, len(raw)), path
    length, tag = struct.unpack_from('<I4s', raw, 12)
    assert tag == b'JSON', path
    document = json.loads(raw[20:20 + length])
    binary_length, tag = struct.unpack_from('<I4s', raw, 20 + length)
    assert tag == b'BIN\0' and len(raw) == 28 + length + binary_length, path
    assert document['asset']['version'] == '2.0'
    assert all('uri' not in b and b['byteLength'] <= binary_length for b in document['buffers'])
    for view in document['bufferViews']:
        assert view.get('byteOffset', 0) + view['byteLength'] <= binary_length, path
    return document


def glb_stats(path):
    doc = glb_document(path)
    meshes = doc['meshes']
    accessors = doc['accessors']
    primitives = [p for m in meshes for p in m['primitives']]
    assert primitives and all(p.get('mode', 4) == 4 and 'NORMAL' in p['attributes'] for p in primitives)
    assert all('material' in p and accessors[p['indices']]['count'] % 3 == 0 for p in primitives)
    images = doc.get('images', [])
    assert all('bufferView' in im and 'uri' not in im for im in images)
    materials = []
    for material in doc.get('materials', []):
        pbr = material.get('pbrMetallicRoughness', {})
        maps = set(pbr) | set(material)
        materials.append({'name': material['name'], 'alphaMode': material.get('alphaMode', 'OPAQUE'),
                          'doubleSided': material.get('doubleSided', False),
                          'maps': sorted(k for k in maps if k.endswith('Texture')),
                          'extensions': sorted(material.get('extensions', {}))})
    return {
        'bytes': path.stat().st_size, 'sha256': sha(path),
        'nodeCount': len(doc['nodes']), 'meshCount': len(meshes), 'drawPrimitives': len(primitives),
        'triangles': sum(accessors[p['indices']]['count'] // 3 for p in primitives),
        'materialCount': len(materials), 'materials': materials,
        'textureCount': len(doc.get('textures', [])), 'embeddedImageCount': len(images),
        'embeddedImageBytes': sum(doc['bufferViews'][im['bufferView']]['byteLength'] for im in images),
        'extensionsUsed': doc.get('extensionsUsed', []), 'extensionsRequired': doc.get('extensionsRequired', []),
    }

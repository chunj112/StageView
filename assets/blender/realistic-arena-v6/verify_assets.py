
"""Re-import every GLB, reconstruct both profiles, and replay the review sightline checks."""
from collections import Counter
import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from pipeline import (
    APPROVED_SHA, BOOKING, CONCERT, EXPORT, HERE, REVIEW, TARGETS, WORKING,
    assert_locked, glb_document, glb_stats, point_bounds, read_json, sha, to_blender, to_web, write_json,
)

assert_locked()
assert Path(bpy.data.filepath).resolve() == WORKING and sha(WORKING) == APPROVED_SHA
manifest = read_json(EXPORT / 'asset-manifest.json')
layout = read_json(EXPORT / manifest['layoutPath'])
runtime = read_json(HERE / 'runtime-layout-source.json')
baseline = read_json(REVIEW / 'verification-3d05.json')['scenes']
rows = layout['seats']
assert manifest['sourceSha256'] == APPROVED_SHA and manifest['layoutVersion'] == layout['layoutVersion']
assert layout['sightlineTargets'] == TARGETS and layout['stageTarget'] == runtime['stageTarget']
assert len(rows) == len({r['id'] for r in rows}) == len(runtime['seats']) == 1200
assert len(layout['sections']) == 5 and len(layout['blocks']) == 17
assert len(manifest['assets']) == 15 and all(entry['dependencies'] == [] for entry in manifest['assets'])
assert {p.name for p in EXPORT.glob('*.glb')} == {entry['path'] for entry in manifest['assets']}
by_id = {r['id']: r for r in rows}
instance_next = Counter()
for index, (row, reference) in enumerate(zip(rows, runtime['seats'])):
    assert all(row[k] == v for k, v in reference.items()) and row['layoutIndex'] == index
    assert row['instanceId'] == instance_next[row['seatType']]
    instance_next[row['seatType']] += 1
    assert row['eyeHeight'] == 1.2 and abs(row['eyePosition'][1] - row['position'][1] - 1.2) < 1e-9
assert instance_next == {'floor': 600, 'grandstand': 600}

camera_error = .0
for name, pose in layout['cameras'].items():
    obj = bpy.data.scenes[pose['scene']].objects[name]
    camera = obj.data
    rotation = Quaternion((pose['quaternion'][3], *pose['quaternion'][:3]))
    for local_axis in ((0, 0, -1), (0, 1, 0)):
        forward = obj.matrix_world.to_quaternion() @ Vector(local_axis)
        camera_error = max(camera_error, (rotation @ Vector(local_axis) - Vector(to_web(forward))).length)
    assert (to_blender(pose['position']) - obj.matrix_world.translation).length < 1e-5
    assert pose['near'] == camera.clip_start and pose['far'] == camera.clip_end
    if pose['seatId']:
        assert (Vector(pose['position']) - Vector(by_id[pose['seatId']]['eyePosition'])).length < 1e-5
        assert math.isclose(math.degrees(pose['fovYRadians']), 65, abs_tol=.001)
    elif pose['type'] == 'orthographic':
        assert pose['frameWidth'] == camera.ortho_scale
assert camera_error < 1e-6 and len(layout['cameras']) == 28

# Fresh Blender data keeps all original geometry out of the import and ray tests.
bpy.ops.wm.read_factory_settings(use_empty=True)
booking = bpy.context.scene
booking.name = BOOKING
concert = bpy.data.scenes.new(CONCERT)
overview = bpy.data.scenes.new('03 | Booking Overview LOD2')
shared = bpy.data.collections.new('Verified booking batches')
envelope = bpy.data.collections.new('Verified concert-only roof and interior')
detail_seats = bpy.data.collections.new('Verified seat instances LOD0')
overview_seats = bpy.data.collections.new('Verified seat instances LOD2')
for scene in (booking, concert, overview):
    scene.collection.children.link(shared)
for scene in (booking, concert):
    scene.collection.children.link(detail_seats)
concert.collection.children.link(envelope)
overview.collection.children.link(overview_seats)

def near_bounds(a, b):
    return max(abs(p - q) for key in ('min', 'max') for p, q in zip(a[key], b[key]))

def imported_mesh_points(objects):
    return [to_web(o.matrix_world @ v.co) for o in objects if o.type == 'MESH' for v in o.data.vertices]

def import_one(entry):
    path = EXPORT / entry['path']
    stats = glb_stats(path)
    assert stats == {k: entry[k] for k in stats}, path
    document = glb_document(path)
    assert not document.get('extensionsRequired') and not document.get('cameras')
    assert 'KHR_lights_punctual' not in document.get('extensionsUsed', [])
    before = set(bpy.data.objects)
    assert 'FINISHED' in bpy.ops.import_scene.gltf(filepath=str(path))
    bpy.context.view_layer.update()
    imported = sorted(set(bpy.data.objects) - before, key=lambda obj: obj.name)
    meshes = [obj for obj in imported if obj.type == 'MESH']
    assert meshes
    points = imported_mesh_points(meshes)
    error = near_bounds(point_bounds(points), entry['bounds'])
    assert error < 5e-5, (path, error)
    triangles = 0
    for obj in meshes:
        mesh = obj.data
        mesh.calc_loop_triangles()
        triangles += len(mesh.loop_triangles)
        assert mesh.materials and mesh.uv_layers
        assert all(abs(normal.vector.length - 1) < .004 for normal in mesh.corner_normals), obj.name
    assert triangles == entry['triangles']
    textures = {(n.image.name, *map(int, n.image.size)) for obj in meshes for m in obj.data.materials
                if m.node_tree for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image}
    assert all(w > 0 and h > 0 for _, w, h in textures), path
    if entry['embeddedImageCount']:
        assert textures, path
    return imported, {
        'boundsErrorM': error, 'reimportedMeshes': len(meshes), 'reimportedTriangles': triangles,
        'decodedImageDimensions': sorted(textures),
    }, document

checks, prototypes, profile_geometry = {}, {}, {}
for entry in manifest['assets']:
    asset = entry['id']
    print('REIMPORT', asset, flush=True)
    objects, checks[asset], document = import_one(entry)
    if asset == 'arena':
        raw = {n['extras']['stageviewMarker']: n.get('translation', [0, 0, 0])
               for n in document['nodes'] if 'stageviewMarker' in n.get('extras', {})}
        opened = {o['stageviewMarker']: to_web(o.matrix_world.translation)
                  for o in objects if 'stageviewMarker' in o}
        assert raw.keys() == opened.keys() == layout['markers'].keys()
        markers_error = max((Vector(point) - Vector(value)).length
                            for key, value in layout['markers'].items() for point in (raw[key], opened[key]))
        assert markers_error < 1e-5
    if entry['type'] == 'seat-prototype':
        assert all(obj.type == 'MESH' and obj.parent is None for obj in objects)
        prototypes[asset] = [(o.data, o.matrix_world.copy()) for o in objects]
        assert entry['sourceObjects'] == 1 and entry['bounds']['min'][1] > -.009
        for obj in objects:
            bpy.data.objects.remove(obj, do_unlink=True)
    else:
        into = envelope if entry['loadGroup'] == 'concert' else shared
        profile_geometry[asset] = [o for o in objects if o.type == 'MESH']
        for obj in objects:
            into.objects.link(obj)
            for collection in list(obj.users_collection):
                if collection != into:
                    collection.objects.unlink(obj)

materials = {m['name']: m for entry in manifest['assets'] for m in entry['materials']}
for name in ('Concrete · ash precast', 'Seat plastic · charcoal', 'Seat plastic · muted navy',
             'Seat upholstery · slate navy', 'Stage floor · dark phenolic sheets'):
    assert {'baseColorTexture', 'metallicRoughnessTexture', 'normalTexture'} <= set(materials[name]['maps']), name
assert 'emissiveTexture' in materials['LED panels · original concert artwork']['maps']
assert 'KHR_materials_transmission' in materials['Glass · optical lens']['extensions']

assets_by_id = {entry['id']: entry for entry in manifest['assets']}
lod_checks = {}
for kind, name in layout['seatOverviewAssets'].items():
    lod = assets_by_id[name]
    detail = assets_by_id[layout['seatAssets'][kind]]
    delta = near_bounds(lod['bounds'], detail['bounds'])
    assert delta < .025 and lod['triangles'] < .35 * detail['triangles'], (name, delta)
    assert {m['name'] for m in lod['materials']} == {m['name'] for m in detail['materials']}
    lod_checks[kind] = {'boundsDeltaM': delta, 'lod0Triangles': detail['triangles'],
                        'lod2Triangles': lod['triangles']}

# Linked Blender mesh data mirrors a Three.js instanced draw per chair material.
# Child transforms are composed actor-first so every material stays on the same seat.
for collection, kinds in ((detail_seats, layout['seatAssets']), (overview_seats, layout['seatOverviewAssets'])):
    for row in rows:
        meshes = prototypes[kinds[row['seatType']]]
        placement = Matrix.Translation(to_blender(row['position'])) @ Matrix.Rotation(row['rotationY'], 4, 'Z')
        for i, (mesh, local) in enumerate(meshes):
            obj = bpy.data.objects.new(f"{row['id']}|{i}", mesh)
            collection.objects.link(obj)
            obj.matrix_world = placement @ local
            obj['seat_id'] = row['id']

expected_roof = {'roof', 'interior'}
assert set(manifest['profiles']['booking']['hide']) == expected_roof
assert set(manifest['profiles']['concert']['load']) - set(manifest['profiles']['booking']['load']) == expected_roof
sightlines = {}
for scene in (booking, concert, overview):
    old_scene = BOOKING if scene == overview else scene.name
    bpy.context.window.scene = scene
    bpy.context.view_layer.update()
    for asset, geometry in profile_geometry.items():
        assert all((o.name in scene.objects) == (scene == concert or asset not in expected_roof) for o in geometry)
    assert {o['seat_id'] for o in scene.objects if 'seat_id' in o} == by_id.keys()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    result = {}
    for key, target in TARGETS.items():
        blocked = {}
        for row in rows:
            eye = to_blender(row['eyePosition'])
            direction = to_blender(target) - eye
            hit, spot, _, _, object_hit, _ = scene.ray_cast(
                depsgraph, eye, direction.normalized(), distance=direction.length - .025)
            if hit:
                blocked[row['id']] = {'by': object_hit.get('seat_id', object_hit.name),
                                      'pointBlender': list(spot)}
        old = baseline[old_scene]['visibility'][key]['all_obstructions']
        assert blocked.keys() == old.keys(), (scene.name, key, blocked)
        delta = 0.0
        for sid, expected in old.items():
            assert blocked[sid]['by'] == expected['by'], (scene.name, key, sid, blocked[sid])
            delta = max(delta, (Vector(blocked[sid]['pointBlender']) - Vector(expected['at'])).length)
        assert delta < (.035 if scene == overview else .001), (scene.name, key, delta)
        result[key] = {'clear': len(rows) - len(blocked), 'obstructed': blocked,
                       'maxHitDeltaRelativeToRounded3d05Meters': delta}
    for spec in layout['cameras'].values():
        if spec['scene'] != scene.name or not spec['seatId']:
            continue
        origin = to_blender(spec['position'])
        for direction in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
            assert not scene.ray_cast(depsgraph, origin, Vector(direction), distance=.045)[0], spec
    sightlines[scene.name] = result
    print('PASS reconstructed', scene.name, flush=True)

assert_locked()
write_json(EXPORT / 'verification-3d06.json', {
    'blenderVersion': bpy.app.version_string, 'sourceSha256': APPROVED_SHA,
    'reimportedAssets': checks, 'assetCount': len(checks), 'seatCount': len(rows),
    'sectionCount': len(layout['sections']), 'blockCount': len(layout['blocks']),
    'cameraCount': len(layout['cameras']), 'maxCameraOrientationVectorError': camera_error, 'lodChecks': lod_checks,
    'markerCount': len(layout['markers']), 'maxMarkerErrorM': markers_error, 'sightlines': sightlines,
})
print('PASS 15 GLB imports, locked masters, camera poses and full LOD0/LOD2 sightline replay.', flush=True)

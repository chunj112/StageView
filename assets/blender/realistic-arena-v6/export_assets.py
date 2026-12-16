
"""Build the versioned GLB package from the independent, byte-identical web copy."""
from collections import Counter, defaultdict
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from assemble_mesh import merge_geometry
from pipeline import (
    APPROVED_SHA, ASSET_VERSION, AXIS, BOOKING, CONCERT, COORDINATES, EXPORT,
    GEOMETRY_TYPES, HERE, REVIEW, SEAT_ASSETS, TARGETS, VERSION, WORKING,
    assert_locked, glb_stats, point_bounds, read_json, sha, to_blender, to_web, write_json,
)

assert_locked()
assert Path(bpy.data.filepath).resolve() == WORKING and sha(WORKING) == APPROVED_SHA
runtime = read_json(HERE / 'runtime-layout-source.json')
old_layout = {s['id']: s for s in read_json(HERE.parent / 'realistic-arena-v3/layout.json')}
source = {s['id']: s for s in runtime['seats']}
assert len(source) == len(runtime['seats']) == 1200 and source.keys() == old_layout.keys()
assert runtime['stageTarget'] == TARGETS['stage_center']
for sid, old in old_layout.items():
    assert all(source[sid][key] == value for key, value in old.items()), sid
booking, concert = [bpy.data.scenes[name] for name in (BOOKING, CONCERT)]
review = read_json(REVIEW / 'review-manifest.json')
bpy.context.window.scene = concert
bpy.context.view_layer.update()
approved_seats = {o['stageview_id']: o for o in concert.objects if 'stageview_id' in o}
for scene in (booking, concert):
    assert scene.unit_settings.system == 'METRIC' and scene.unit_settings.scale_length == 1
    seats = {o['stageview_id']: o for o in scene.objects if 'stageview_id' in o}
    assert seats.keys() == source.keys() and len({o.data for o in seats.values()}) == 2
    for sid, obj in seats.items():
        row = source[sid]
        assert obj == approved_seats[sid]
        assert obj.name == sid and obj['section_id'] == row['sectionId'] and obj['block_id'] == row['blockId']
        assert (obj.matrix_world.translation - to_blender(row['position'])).length < 1e-5
        forward = obj.matrix_world.to_quaternion() @ Vector((0, 1, 0))
        yaw = row['rotationY']
        assert (forward - Vector((-math.sin(yaw), math.cos(yaw), 0))).length < 1e-6
        assert row['eyeHeight'] == 1.2 and tuple(obj.scale) == (1, 1, 1)

layout_rows, sections_by_id, block_points = [], defaultdict(list), defaultdict(list)
serials = Counter()
for index, row in enumerate(runtime['seats']):
    kind = 'grandstand' if row['sectionId'].endswith('grandstand') else 'floor'
    obj = approved_seats[row['id']]
    corners = [to_web(obj.matrix_world @ Vector(corner)) for corner in obj.bound_box]
    block_points[row['blockId']].extend(corners)
    sections_by_id[row['sectionId']].extend(corners)
    layout_rows.append({**row, 'seatType': kind, 'layoutIndex': index, 'instanceId': serials[kind]})
    serials[kind] += 1
assert serials == {'floor': 600, 'grandstand': 600}
sections = []
for section in runtime['sections']:
    sid = section['id']
    bounds = point_bounds(sections_by_id[sid])
    sections.append({**section, 'bounds': bounds,
                     'center': [(a + b) / 2 for a, b in zip(bounds['min'], bounds['max'])],
                     'blockIds': sorted(k for k in block_points if k.rsplit('-', 1)[0] == sid)})
blocks = [{'id': bid, 'sectionId': bid.rsplit('-', 1)[0], 'bounds': point_bounds(points)}
          for bid, points in sorted(block_points.items())]
assert len(sections) == 5 and len(blocks) == 17

cameras = {}
for name, spec in review['cameras'].items():
    camera = bpy.data.scenes[spec['scene']].objects[name]
    data = camera.data
    rotation = AXIS.to_quaternion() @ camera.matrix_world.to_quaternion()
    pose = {'position': to_web(camera.matrix_world.translation),
            'quaternion': [rotation.x, rotation.y, rotation.z, rotation.w],
            'near': data.clip_start, 'far': data.clip_end,
            'scene': spec['scene'], 'seatId': spec['seat_id']}
    if data.type == 'ORTHO':
        pose.update(type='orthographic', frameWidth=data.ortho_scale, referenceAspect=16 / 9)
    else:
        pose.update(type='perspective', fovYRadians=2 * math.atan(data.sensor_height / (2 * data.lens)),
                    referenceAspect=16 / 9, sensorFit=data.sensor_fit,
                    lensMm=data.lens, sensorWidthMm=data.sensor_width, sensorHeightMm=data.sensor_height)
        if data.sensor_fit != 'VERTICAL':
            pose['fovYRadians'] = 2 * math.atan(data.sensor_width / (2 * data.lens * 16 / 9))
    if pose['seatId']:
        assert (Vector(pose['position']) - Vector(source[pose['seatId']]['eyePosition'])).length < 1e-5
        assert abs(math.degrees(pose['fovYRadians']) - 65) < .001
    cameras[name] = pose

markers = {'Arena origin': [0, 0, 0], 'Stage target': TARGETS['stage_center'],
           'LED target': TARGETS['led_center']}
markers.update({f"Section center | {row['id']}": row['center'] for row in sections})
for sid in ('vip-floor-A-1-9', 'left-grandstand-C-1-6', 'rear-grandstand-B-5-8',
            'rear-grandstand-A-1-1', 'rear-grandstand-D-1-10'):
    markers[f'Seat origin | {sid}'] = source[sid]['position']
    markers[f'Seat eye | {sid}'] = source[sid]['eyePosition']

floor = concert.objects['Arena floor / seats at datum Z=0']
def groups():
    def collection(name, nested=False):
        col = bpy.data.collections[name]
        return sorted((o for o in (col.all_objects if nested else col.objects)
                       if o.type in GEOMETRY_TYPES), key=lambda o: o.name)

    base = collection('01 | Arena shell and concourse')
    terraces = collection('02 | Tiered concrete and aisles')
    rails = [o for o in terraces if 'rail' in o.name.lower()]
    assert rails
    return {
        'arena': [o for o in base if o != floor]
                 + collection('ARCHITECTURE | Joints, doors and wayfinding', True)
                 + collection('08 | Section labels', True),
        'floor': [floor],
        'grandstands': [o for o in terraces if o not in rails],
        'railings': rails,
        'stage': collection('MAIN_STAGE', True) + collection('LED_SCREENS', True)
                 + collection('BACKSTAGE', True),
        'roof': collection('ROOF | Interior only', True),
        'audio': collection('AUDIO_SYSTEM', True),
        'truss': collection('TRUSS', True),
        'lighting-equipment': collection('LIGHTING_FIXTURES', True),
        'foh': collection('FOH', True),
        'interior': collection('INTERIOR | Enclosed arena', True),
    }

static = groups()
interior_ids = ('roof', 'interior')
for scene in (booking, concert):
    wanted = {o for o in scene.objects if o.type in GEOMETRY_TYPES and 'stageview_id' not in o}
    exported = [o for name, batch in static.items() if scene == concert or name not in interior_ids for o in batch]
    assert len(exported) == len(set(exported)) and set(exported) == wanted, (
        scene.name, sorted(o.name for o in wanted - set(exported)))

static['seat-floor'] = [approved_seats['vip-floor-A-1-9']]
static['seat-grandstand'] = [approved_seats['rear-grandstand-B-5-8']]
overview_seat_assets = {kind: asset + '-overview' for kind, asset in SEAT_ASSETS.items()}
layout = {
    'schemaVersion': 1, 'layoutId': VERSION, 'layoutVersion': VERSION, 'coordinates': COORDINATES,
    'venue': runtime['venue'], 'stageTarget': TARGETS['stage_center'], 'sightlineTargets': TARGETS,
    'sections': sections, 'blocks': blocks, 'seatAssets': SEAT_ASSETS, 'seats': layout_rows,
    'seatOverviewAssets': overview_seat_assets, 'cameras': cameras, 'markers': markers,
}

def capture_lights(scene):
    lights = []
    for obj in sorted(scene.objects, key=lambda light: light.name):
        if obj.type != 'LIGHT':
            continue
        data = obj.data
        ahead = obj.matrix_world.to_quaternion() @ Vector((0, 0, -1))
        spec = {'name': obj.name, 'blenderType': data.type, 'position': to_web(obj.matrix_world.translation),
                'direction': to_web(ahead), 'colorLinear': list(data.color), 'blenderPower': data.energy}
        if data.type == 'AREA':
            spec.update(shape=data.shape, width=data.size, height=data.size_y)
        elif data.type == 'SPOT':
            spec.update(outerHalfAngle=data.spot_size / 2, blenderSpotBlend=data.spot_blend)
        lights.append(spec)
    return {'lights': lights, 'blenderExposure': scene.view_settings.exposure,
            'blenderViewTransform': scene.view_settings.view_transform}

EXPORT.mkdir(parents=True, exist_ok=True)
write_json(EXPORT / 'layout.stageview-arena-v1.json', layout, compact=True)
write_json(EXPORT / 'lighting-reference.json', {
    'coordinates': COORDINATES, 'bakedLighting': False, 'punctualLightsEmbedded': False,
    'note': 'Reference positions and color only. Blender power, exposure, shadows and area lights need web calibration.',
    'profiles': {'booking': capture_lights(booking), 'concert': capture_lights(concert)},
})
destination = bpy.data.collections.new('StageView web export batches')
concert.collection.children.link(destination)
lod_source = bpy.data.collections.new('StageView export-only LOD sources')
concert.collection.children.link(lod_source)
for kind, asset in overview_seat_assets.items():
    obj = static[SEAT_ASSETS[kind]][0].copy()
    lod_source.objects.link(obj)
    decimate = obj.modifiers.new('Overview chair detail budget', 'DECIMATE')
    decimate.ratio = .24
    decimate.use_collapse_triangulate = True
    static[asset] = [obj]
bpy.context.view_layer.update()
depsgraph = bpy.context.evaluated_depsgraph_get()
asset_rows = []
for asset, sources in static.items():
    print('BUILD', asset, len(sources), flush=True)
    overview_seat = asset in overview_seat_assets.values()
    local_pivot = asset in SEAT_ASSETS.values() or overview_seat
    nodes, source_stats = merge_geometry(sources, destination, depsgraph, asset, local_pivot=local_pivot)
    bounds = point_bounds([to_web(vertex.co) for obj in nodes for vertex in obj.data.vertices])
    if asset == 'arena':
        for name, point in markers.items():
            marker = bpy.data.objects.new(name, None)
            marker['stageviewMarker'] = name
            marker.location = to_blender(point)
            destination.objects.link(marker)
            nodes.append(marker)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for obj in nodes:
        obj.select_set(True)
    path = EXPORT / f'{asset}.glb'
    temporary = path.with_name(f'.{asset}.partial.glb')
    result = bpy.ops.export_scene.gltf(
        filepath=str(temporary), export_format='GLB', use_selection=True, export_yup=True,
        export_cameras=False, export_lights=False, export_animations=False,
        export_extras=asset == 'arena', export_image_format='AUTO', export_normals=True,
        export_draco_mesh_compression_enable=False, export_meshopt_compression_enable=False,
        export_use_ktx_compression=False,
    )
    assert 'FINISHED' in result
    stats = glb_stats(temporary)
    assert stats['triangles'] == source_stats['sourceTriangles'] - source_stats['degenerateTrianglesRemoved'], asset
    temporary.replace(path)
    for obj in nodes:
        bpy.data.objects.remove(obj, do_unlink=True)
    asset_rows.append({
        'id': asset, 'path': path.name, 'type': 'seat-prototype' if local_pivot else 'static-geometry',
        'lod': 'LOD2' if overview_seat else 'LOD0',
        'dependencies': [], 'layoutVersion': VERSION, 'coordinates': COORDINATES,
        'space': 'instance-local' if local_pivot else 'venue-world',
        'loadGroup': 'seat-overview' if overview_seat else 'concert' if asset in interior_ids else 'booking',
        'bounds': bounds, **source_stats, **stats,
    })

booking_ids = [row['id'] for row in asset_rows if row['loadGroup'] == 'booking']
write_json(EXPORT / 'asset-manifest.json', {
    'schemaVersion': 1, 'assetVersion': ASSET_VERSION, 'layoutVersion': VERSION, 'coordinates': COORDINATES,
    'sourceSha256': APPROVED_SHA, 'layoutPath': 'layout.stageview-arena-v1.json',
    'lightingReferencePath': 'lighting-reference.json', 'assets': asset_rows,
    'profiles': {
        'booking': {'load': booking_ids, 'hide': list(interior_ids)},
        'bookingOverview': {'load': [row for row in booking_ids if row not in SEAT_ASSETS.values()]
                            + list(overview_seat_assets.values()), 'hide': list(interior_ids)},
        'concert': {'load': [*booking_ids, *interior_ids], 'hide': []},
    },
})
write_json(HERE / 'approved-release.json', {
    'assetVersion': ASSET_VERSION, 'layoutVersion': VERSION, 'blenderVersion': bpy.app.version_string,
    'reviewFile': 'realistic-arena-v5/stageview-master-review-v1.blend',
    'approvedFile': 'realistic-arena-v6/stageview-master-approved-v1.blend',
    'approvedSha256': APPROVED_SHA, 'approvedAt': '2026-12-16T13:41:00+07:00',
    'seatCount': len(layout_rows), 'sectionCount': len(sections), 'blockCount': len(blocks),
})
assert_locked()
print('PASS compiled', len(asset_rows), 'GLBs from the locked master copy.', flush=True)

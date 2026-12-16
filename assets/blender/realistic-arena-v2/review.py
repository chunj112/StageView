"""Verify metric transforms and derive geometric visibility from the actual open scenes."""
from collections import Counter
import csv
import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

EXPECTED = {
    'vip-floor': 240, 'premium-floor': 360,
    'left-grandstand': 200, 'right-grandstand': 200, 'rear-grandstand': 200,
}
TARGETS = {
    'stage_center': Vector((0, 27.5, 2.95)),
    'led_center': Vector((0, 34.26, 5.85)),
}
KNOWN = ('rear-grandstand-A-1-1', 'rear-grandstand-D-1-10')
EYE = 1.20


def layout_audit(scene, csv_path, runtime_json):
    with Path(csv_path).open(newline='', encoding='utf-8-sig') as stream:
        rows = list(csv.DictReader(stream))
    source = json.loads(Path(runtime_json).read_text(encoding='utf-8'))
    authored = {row['id']: row for row in source}
    seats = {obj['stageview_id']: obj for obj in scene.objects if 'stageview_id' in obj}
    assert len(rows) == len(source) == len(seats) == len(authored) == 1200
    assert len({row['seat_id'] for row in rows}) == 1200
    assert scene.unit_settings.system == 'METRIC'
    assert scene.unit_settings.scale_length == 1.0
    assert Counter(obj['section'] for obj in seats.values()) == EXPECTED
    assert len({obj.data.as_pointer() for obj in seats.values()}) == 1
    errors = Counter()
    for row in rows:
        sid = row['seat_id']
        obj, runtime = seats[sid], authored[sid]
        x, y, z, yaw = [float(row[k]) for k in ('three_x', 'three_y', 'three_z', 'three_yaw')]
        assert row['section_id'] == runtime['sectionId'] == obj['section']
        assert obj.name == sid
        csv_error = (Vector((x, y, z)) - Vector(runtime['position'])).length
        world_error = (obj.matrix_world.translation - Vector((x, -z, y))).length
        vector = Vector((-math.sin(yaw), math.cos(yaw), 0))
        rotation_error = (obj.matrix_world.to_quaternion() @ Vector((0, 1, 0)) - vector).length
        assert csv_error < 1e-6 and abs(yaw-runtime['rotationY']) < 1e-10, sid
        assert world_error < 1e-5 and rotation_error < 1e-6, sid
        assert runtime['eyeHeight'] == EYE and tuple(obj.scale) == (1, 1, 1), sid
        errors['max_csv_to_source_m'] = max(errors['max_csv_to_source_m'], csv_error)
        errors['max_blender_position_m'] = max(errors['max_blender_position_m'], world_error)
        errors['max_forward_vector_error'] = max(errors['max_forward_vector_error'], rotation_error)
    for camera in scene.objects:
        if camera.type == 'CAMERA' and 'seat_id' in camera:
            assert (camera.matrix_world.translation - seats[camera['seat_id']].location
                    - Vector((0, 0, EYE))).length < 1e-5, camera.name
    return seats, {'seat_count': len(seats), 'sections': EXPECTED, 'eye_height_m': EYE, **errors}


def rays(scene, seats):
    bpy.context.window.scene = scene
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    obstructions = {name: {} for name in TARGETS}
    for seat_id, obj in seats.items():
        eye = obj.matrix_world.translation + Vector((0, 0, EYE))
        for name, target in TARGETS.items():
            direction = target - eye
            hit, spot, _, _, obstacle, _ = scene.ray_cast(
                depsgraph, eye, direction.normalized(), distance=direction.length-.025)
            if hit:
                obstructions[name][seat_id] = {
                    'by': obstacle.name, 'at': [round(v, 4) for v in spot],
                    'in_blocker_space': [round(v, 4) for v in obstacle.matrix_world.inverted() @ spot],
                }
    return {
        name: {
            'clear': len(seats) - len(blocked), 'obstructed': len(blocked),
            'known_seats': {sid: blocked.get(sid) for sid in KNOWN},
            'all_obstructions': blocked,
        } for name, blocked in obstructions.items()
    }

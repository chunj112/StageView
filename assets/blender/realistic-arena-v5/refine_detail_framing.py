"""Apply the close-up framing fix to the existing review checkpoint."""
import hashlib
import json
from pathlib import Path
import sys

import bpy

folder = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(folder))
from framing import DETAILS, fit_detail

master = folder / 'stageview-master-review-v1.blend'
revision = folder / 'camera-framing-revision.json'
record = json.loads(revision.read_text(encoding='utf-8'))
assert Path(bpy.data.filepath).resolve() == master
assert hashlib.sha256(master.read_bytes()).hexdigest() == record['after']
assert 'lens_mm' not in record
scene = bpy.data.scenes['01 | Booking Overview']
bpy.context.window.scene = scene
bpy.context.view_layer.update()
record['lens_mm'] = {}
for name, (render, seat_id) in DETAILS.items():
    camera = scene.objects[name]
    before = camera.data.lens
    fit_detail(scene, camera, scene.objects[seat_id])
    if camera.data.lens != before:
        record['lens_mm'][name] = [before, camera.data.lens]
        record['rerender'].append(render)
assert record['lens_mm']
record['only_change'] = 'orthographic overview scale and chair close-up lens for 16:9 framing'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(master), compress=True)
record['after'] = hashlib.sha256(master.read_bytes()).hexdigest()
revision.write_text(json.dumps(record, indent=2), encoding='utf-8')

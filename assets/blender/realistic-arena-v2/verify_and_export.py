
"""Open the delivered blend, audit both scenes, and optionally export a cutaway GLB."""
import argparse
import json
import sys
from pathlib import Path

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0,str(Path(__file__).parent))
from review import KNOWN, layout_audit, rays

parser=argparse.ArgumentParser()
parser.add_argument('--csv',type=Path,required=True)
parser.add_argument('--layout',type=Path,required=True)
parser.add_argument('--export',action='store_true')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
out=Path(bpy.data.filepath).parent
assert Path(bpy.data.filepath).name=='StageView-3D02.blend'
cutaway=bpy.data.scenes['01 | Booking Overview']
room=bpy.data.scenes['02 | Concert Interior']
assert bpy.context.scene==cutaway and cutaway.camera.name.startswith('01')
assert '05 | Roof - enable for interior' not in cutaway.collection.children
assert room.collection.children['05 | Roof - enable for interior'].hide_render is False
assert 'Closed ceiling weather deck' in room.objects and 'Closed ceiling weather deck' not in cutaway.objects
top=bpy.data.objects['02 · Top view']
for x in (-31,31):
    for y in (-41,41):
        uv=world_to_camera_view(cutaway,top,Vector((x,y,0)))
        assert 0<uv.x<1 and 0<uv.y<1,tuple(uv)
all_scenes={}
for scene in (cutaway,room):
    bpy.context.window.scene=scene
    bpy.context.view_layer.update()
    seats,layout=layout_audit(scene,args.csv,args.layout)
    result=rays(scene,seats)
    depsgraph=bpy.context.evaluated_depsgraph_get()
    verified_eyes=0
    for seat in seats.values():
        eye=seat.matrix_world.translation+Vector((0,0,1.20))
        for direction in ((1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)):
            assert not scene.ray_cast(depsgraph,eye,Vector(direction),distance=.045)[0],seat.name
        verified_eyes+=1
    layout['eye_clearance_six_rays_45mm']=verified_eyes
    all_scenes[scene.name]={'layout':layout,'visibility':result}
    print(scene.name, {name:(entry['clear'],entry['obstructed']) for name,entry in result.items()})
    print('Edge spots:',{name:entry['known_seats'] for name,entry in result.items()})
    assert all(seats[sid].data==seats[KNOWN[0]].data for sid in KNOWN)
baseline=json.loads((out/'sightlines-baseline.json').read_text(encoding='utf-8'))
room_results=all_scenes[room.name]['visibility']
delta={key:{
    'newly_blocked': sorted(set(room_results[key]['all_obstructions'])-set(original['all_obstructions'])),
    'newly_clear': sorted(set(original['all_obstructions'])-set(room_results[key]['all_obstructions'])),
} for key, original in baseline.items()}
print('Compared with 3D.01:',delta)
assert all(not metrics['newly_blocked'] for metrics in delta.values()),delta
(out/'verification-v2.json').write_text(json.dumps({'scenes':all_scenes,'change_vs_3d01':delta},
    ensure_ascii=False,indent=2),encoding='utf-8')
print('PASS: reopened v2, exact IDs, transforms, shared chair mesh and eye heights in both scenes.')

if args.export:
    bpy.context.window.scene=cutaway
    bpy.ops.object.select_all(action='DESELECT')
    for obj in cutaway.objects:
        if (obj.type=='MESH' or obj.name.startswith('Chair instances |')) and not obj.hide_render:
            obj.select_set(True)
    props=bpy.ops.export_scene.gltf.get_rna_type().properties
    options={'filepath':str(out/'StageView-3D02-cutaway-preview.glb'),'export_format':'GLB',
             'use_selection':True,'export_cameras':False,'export_lights':False,'export_apply':True,
             'export_extras':True}
    if 'export_gpu_instances' in props:
        options['export_gpu_instances']=True
    result=bpy.ops.export_scene.gltf(**options)
    assert 'FINISHED' in result

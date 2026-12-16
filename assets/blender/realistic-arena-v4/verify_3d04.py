"""Verify the saved Blender master without rendering or saving it again."""
import hashlib
import json
import math
from pathlib import Path
import runpy
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode=True
out=Path(__file__).resolve().parent
sys.path.insert(0,str(out))
from audit import full_arena_bound, inherited

v3=out.parent/'realistic-arena-v3'
v2=out.parent/'realistic-arena-v2'
manifest=json.loads((out/'scene-manifest.json').read_text(encoding='utf-8'))
layout={row['id']:row for row in json.loads((v3/'layout.json').read_text(encoding='utf-8'))}
reference=json.loads((out/'inherited-3d03.json').read_text(encoding='utf-8'))
baseline=json.loads((v3/'verification-3d03.json').read_text(encoding='utf-8'))
rays=runpy.run_path(str(v2/'review.py'))['rays']
assert Path(bpy.data.filepath).name=='StageView-3D04.blend'
assert bpy.context.scene.name=='01 | Booking Overview'
for path in (v3/'StageView-3D03.blend',out/'StageView-3D03.backup.blend'):
    assert hashlib.sha256(path.read_bytes()).hexdigest()==manifest['source_sha256']
assert len(layout)==1200 and len(reference)==len(bpy.data.scenes)==2

def convert(v):
    return Vector((v[0],-v[2],v[1]))

summaries={}
for scene in bpy.data.scenes:
    bpy.context.window.scene=scene
    bpy.context.view_layer.update()
    history=inherited(scene)
    before=reference[scene.name]
    for kind,values in before.items():
        for name,value in values.items():
            assert history[kind][name]==value,(scene.name,kind,name)
    visible_roof=scene.name=='02 | Concert Interior'
    assert ('ROOF | Interior only' in scene.collection.children)==visible_roof
    assert ('INTERIOR | Enclosed arena' in scene.collection.children)==visible_roof
    if not visible_roof:
        near=scene.objects['3D04 BOOKING NEAR TOP']
        assert all(.05 <= p.x <= .95 and .05 <= p.y <= .95 for p in full_arena_bound(scene,near))
    found={o['stageview_id']:o for o in scene.objects if 'stageview_id' in o}
    assert found.keys()==layout.keys()
    assert len({o.data.as_pointer() for o in found.values()})==2
    max_position,max_yaw_error=0,0
    for sid,obj in found.items():
        row=layout[sid]
        assert obj.name==sid and obj['section_id']==row['sectionId'] and obj['block_id']==row['blockId']
        assert row['eyeHeight']==1.2
        max_position=max(max_position,(obj.matrix_world.translation-convert(row['position'])).length)
        yaw=row['rotationY']
        direct=Vector((-math.sin(yaw),math.cos(yaw),0))
        max_yaw_error=max(max_yaw_error,(obj.matrix_world.to_quaternion()@Vector((0,1,0))-direct).length)
    assert max_position<1e-5 and max_yaw_error<1e-6
    camera_count=0
    for camera in scene.objects:
        if camera.type!='CAMERA' or not camera.get('seat_id'):
            continue
        anchor=layout[camera['seat_id']]
        assert (camera.matrix_world.translation-convert(anchor['eyePosition'])).length<1e-5
        fov=math.degrees(2*math.atan(camera.data.sensor_height/(2*camera.data.lens)))
        assert abs(fov-65)<.001,camera.name
        camera_count+=1
    stage_center=Vector((0,27.5,2.95))
    for view in manifest['views']:
        if view['scene']!=scene.name or not view['seat'] or view['id'] in ('14-side','15-back','16-ceiling'):
            continue
        camera=scene.objects[view['camera']]
        direction=camera.matrix_world.to_quaternion()@Vector((0,0,-1))
        assert direction.dot((stage_center-camera.location).normalized())>.99999,camera.name
    visibility=rays(scene,found)
    old=baseline['scenes'][scene.name]['visibility']
    for key,measured in visibility.items():
        previous=set(old[key]['all_obstructions'])
        actual=set(measured['all_obstructions'])
        measured['new_blocked']=sorted(actual-previous)
        measured['new_clear']=sorted(previous-actual)
    summaries[scene.name]={'seat_count':len(found),'camera_eyes':camera_count,
        'max_position_error_m':max_position,'max_yaw_vector_error':max_yaw_error,
        'inherited_object_matrices_and_cameras':len(before['objects']),
        'inherited_mesh_geometries':len(before['meshes']),'visibility':visibility}
    print(scene.name,{key:(v['clear'],v['obstructed'],v['new_blocked']) for key,v in visibility.items()},flush=True)

surfaces={}
textures={}
for mat in bpy.data.materials:
    if not mat.use_nodes:
        continue
    if 'sv04_repeat_m' not in mat and not mat.name.startswith(('LED panels ·','Glass ·')):
        continue
    assert mat.node_tree.nodes.get('Principled BSDF') is not None
    images=[node.image for node in mat.node_tree.nodes if node.type=='TEX_IMAGE']
    for image in images:
        assert image.packed_file
        textures[image.name]={'size':list(image.size),'packed_bytes':image.packed_file.size,
                              'space':image.colorspace_settings.name}
    surfaces[mat.name]={'repeat_m':mat.get('sv04_repeat_m'),'maps':[im.name for im in images]}
uv_count=0
for mesh in bpy.data.meshes:
    if any(m is not None and 'sv04_repeat_m' in m for m in mesh.materials):
        data=mesh.uv_layers.get('SV04 meter tiles')
        assert data and mesh.uv_layers.active==data
        assert len(data.uv)==len(mesh.loops)
        uv_count+=1
    if any(m is not None and m.name.startswith('LED panels ·') for m in mesh.materials):
        assert mesh.uv_layers.active and mesh.uv_layers.active.name=='LED layout'
result={'source_sha256':manifest['source_sha256'],'scenes':summaries,'surfaces':surfaces,
        'packed_textures':textures,'meter_uv_meshes':uv_count}
(out/'verification-3d04.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
assert not any(ray['new_blocked'] for s in summaries.values() for ray in s['visibility'].values())
print('PASS 3D.04: inherited geometry, matrices and cameras; layouts; packed material tiles; and no new blocked rays.')

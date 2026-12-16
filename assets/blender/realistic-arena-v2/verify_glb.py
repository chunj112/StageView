
"""Verify exported geometry and instance transforms from raw glTF, then re-import GLB."""
import argparse
import json
import math
import struct
import sys
from pathlib import Path

import bpy
from mathutils.kdtree import KDTree

parser=argparse.ArgumentParser()
parser.add_argument('--glb',type=Path,required=True)
parser.add_argument('--layout',type=Path,required=True)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
data=args.glb.read_bytes()
magic,version,declared=struct.unpack_from('<4sII',data)
assert magic==b'glTF' and version==2 and declared==len(data)
size,chunk=struct.unpack_from('<I4s',data,12)
assert chunk==b'JSON'
document=json.loads(data[20:20+size])
binary=memoryview(data)[20+size+8:]
expected=json.loads(args.layout.read_text(encoding='utf-8'))
index=KDTree(len(expected))
for i,row in enumerate(expected):
    index.insert(row['position'],i)
index.balance()

def floats(no,components):
    accessor=document['accessors'][no]
    view=document['bufferViews'][accessor['bufferView']]
    start=view.get('byteOffset',0)+accessor.get('byteOffset',0)
    stride=view.get('byteStride',components*4)
    assert accessor['componentType']==5126
    return [struct.unpack_from('<'+'f'*components,binary,start+i*stride) for i in range(accessor['count'])]

def triangles(mesh):
    return sum(document['accessors'][p.get('indices',p['attributes']['POSITION'])]['count']//3
               for p in mesh['primitives'] if p.get('mode',4)==4)

seat_nodes=[node for node in document['nodes'] if 'mesh' in node and
            document['meshes'][node['mesh']]['name'].startswith('StageView | Contoured')]
assert len(seat_nodes)==5 and 'EXT_mesh_gpu_instancing' in document['extensionsUsed']
seen=set()
error_max=yaw_max=0
seen_meshes=set()
for node in seat_nodes:
    seen_meshes.add(node['mesh'])
    attrs=node['extensions']['EXT_mesh_gpu_instancing']['attributes']
    positions=floats(attrs['TRANSLATION'],3)
    rotations=floats(attrs['ROTATION'],4)
    for position,q in zip(positions,rotations):
        _,i,error=index.find(position)
        assert error<.0001 and i not in seen,(i,error)
        seen.add(i)
        expected_yaw=expected[i]['rotationY']
        got_yaw=2*math.atan2(q[1],q[3])
        delta_angle=abs(math.atan2(math.sin(got_yaw-expected_yaw),math.cos(got_yaw-expected_yaw)))
        assert delta_angle<.0001 and abs(q[0])+abs(q[2])<.0001,(i,q,expected_yaw)
        error_max=max(error,error_max)
        yaw_max=max(delta_angle,yaw_max)
assert len(seen)==1200 and len(seen_meshes)==1
textures=[{'name':image.get('name'),'bytes':document['bufferViews'][image['bufferView']]['byteLength'],'mime':image.get('mimeType')}
          for image in document.get('images',[]) if 'bufferView' in image]
report={'bytes':len(data),'meshes':len(document['meshes']),'nodes':len(document['nodes']),
        'extensions':document.get('extensionsUsed',[]),'seat_nodes':len(seat_nodes),'seat_meshes':len(seen_meshes),
        'seat_instances':len(seen),'max_position_error_m':error_max,'max_yaw_error_rad':yaw_max,
        'unique_mesh_triangles':sum(triangles(mesh) for mesh in document['meshes']),
        'seat_mesh_triangles':sum(triangles(document['meshes'][i]) for i in seen_meshes),'embedded_images':textures}
bpy.ops.wm.read_factory_settings(use_empty=True)
assert 'FINISHED' in bpy.ops.import_scene.gltf(filepath=str(args.glb))
scene=bpy.context.scene
imported=[obj for obj in scene.objects if obj.type=='MESH']
assert imported
report['reopened_mesh_objects']=len(imported)
report['reopened_chair_objects']=sum(obj.data.name.startswith('StageView | Contoured') for obj in imported)
assert report['reopened_chair_objects']==1200
(args.glb.parent/'verification-glb.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print('PASS GLB:',json.dumps(report))

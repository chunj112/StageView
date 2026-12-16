"""Check the reopened 3D.03 file against the approved dimensions, layout and ray results."""
import hashlib
import json
import math
from pathlib import Path
import runpy

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

out=Path(__file__).resolve().parent
previous=out.parent/'realistic-arena-v2'
source=previous/'StageView-3D02.blend'
manifest=json.loads((out/'scene-manifest.json').read_text(encoding='utf-8'))
assert Path(bpy.data.filepath).name=='StageView-3D03.blend'
assert hashlib.sha256(source.read_bytes()).hexdigest()==manifest['source_sha256']
assert hashlib.sha256((out/'StageView-3D02.backup.blend').read_bytes()).hexdigest()==manifest['source_sha256']
layout={r['id']:r for r in json.loads((out/'layout.json').read_text(encoding='utf-8'))}
raycast=runpy.run_path(str(previous/'review.py'))['rays']
baseline=json.loads((previous/'verification-v2.json').read_text(encoding='utf-8'))
dims={'Rounded concrete foundation':(62,82,.90),'Stage deck':(25,12,1.55),
      'Runway':(3.5,10.5,1.545),'Thrust platform':(5.4,3.7,1.559)}
assert len(layout)==1200 and len(bpy.data.scenes)==2
for name,expected in dims.items():
    assert (Vector(expected)-bpy.data.objects[name].dimensions).length<1e-5,name

def web(vec):
    return Vector((vec[0],-vec[2],vec[1]))

def supports(scene):
    deps=bpy.context.evaluated_depsgraph_get()
    verts,faces=[],[]
    for obj in scene.objects:
        if not obj.name.startswith(('Arena floor / seats at datum','Tier ')):
            continue
        evaluated=obj.evaluated_get(deps)
        mesh=evaluated.to_mesh()
        start=len(verts)
        verts.extend(obj.matrix_world@v.co for v in mesh.vertices)
        faces.extend(tuple(start+i for i in p.vertices) for p in mesh.polygons)
        evaluated.to_mesh_clear()
    return BVHTree.FromPolygons(verts,faces)

def near_overlaps(seats):
    objects=list(seats.values())
    index=KDTree(len(objects))
    for i,obj in enumerate(objects): index.insert(obj.matrix_world.translation,i)
    index.balance()
    def footprint(obj):
        q=obj.matrix_world.to_quaternion()
        axes=[(q@Vector(v)).xy.normalized() for v in ((1,0,0),(0,1,0))]
        points=[(obj.matrix_world@Vector(p)).xy for p in obj.bound_box]
        return axes,points
    boxes=[footprint(obj) for obj in objects]
    overlaps=[]
    for i,obj in enumerate(objects):
        position=obj.matrix_world.translation
        a,points_a=boxes[i]
        for other,j,_ in index.find_range(position,1.0):
            if j<=i or abs(other.z-position.z)>.86:
                continue
            b,points_b=boxes[j]
            for axis in a+b:
                p=[v.dot(axis) for v in points_a]
                q=[v.dot(axis) for v in points_b]
                if max(p) <= min(q)+.001 or max(q) <= min(p)+.001:
                    break
            else:
                overlaps.append((obj.name,objects[j].name))
    return overlaps

result={}
for scene in bpy.data.scenes:
    bpy.context.window.scene=scene
    bpy.context.view_layer.update()
    seats={o['stageview_id']:o for o in scene.objects if 'stageview_id' in o}
    assert seats.keys()==layout.keys() and len(seats)==1200
    assert scene.unit_settings.system=='METRIC'
    origin_error,forward_error=0.,0.
    mapping={}
    for key,row in layout.items():
        obj=seats[key]
        assert obj.name==key and obj['section_id']==obj['section']==row['sectionId']
        assert obj['block_id']==row['blockId'] and abs(row['eyeHeight']-1.2)<1e-8
        assert tuple(obj.scale)==(1,1,1) and row['position'][1]+1.2==row['eyePosition'][1]
        origin_error=max(origin_error,(obj.matrix_world.translation-web(row['position'])).length)
        yaw=row['rotationY']
        forward_error=max(forward_error,(obj.matrix_world.to_quaternion()@Vector((0,1,0))-
            Vector((-math.sin(yaw),math.cos(yaw),0))).length)
        mapping.setdefault(obj.data.name,set()).add(row['sectionId'])
    assert origin_error<1e-5 and forward_error<1e-6
    assert len(mapping)==2 and sorted(map(len,mapping.values()))==[2,3]
    cameras={}
    for obj in scene.objects:
        sid=obj.get('seat_id')
        if obj.type!='CAMERA' or not sid: continue
        error=(obj.matrix_world.translation-web(layout[sid]['eyePosition'])).length
        assert error<1e-5,(obj.name,error)
        cameras[obj.name]={'seat_id':sid,'eye_m':list(obj.matrix_world.translation),'error_m':error}

    checks=supports(scene)
    max_gap=0.
    for obj in seats.values():
        stand=obj['section_id'].endswith('grandstand')
        offsets=((- .208,-.011),(.208,-.011)) if stand else tuple((s*.195,y) for s in (-1,1) for y in (-.158,.181))
        for x,y in offsets:
            floor=obj.matrix_world@Vector((x,y,.06))
            hit,_,_,distance=checks.ray_cast(floor,Vector((0,0,-1)),.087)
            assert hit is not None,(obj.name,x,y)
            gap=abs(distance-.060)
            assert gap<.013,(obj.name,gap)
            max_gap=max(max_gap,gap)
    overlaps=near_overlaps(seats)
    assert not overlaps,overlaps[:6]
    stats={}
    for obj in {seat.data.name:seat for seat in seats.values()}.values():
        mesh=obj.data
        mesh.calc_loop_triangles()
        edit=bmesh.new()
        edit.from_mesh(mesh)
        volume=edit.calc_volume(signed=True)
        manifold=all(edge.is_manifold for edge in edit.edges)
        edit.free()
        min_z=min(v.co.z for v in mesh.vertices)
        max_z=max(v.co.z for v in mesh.vertices)
        assert min_z>=-.001 and .79<max_z<.89,(mesh.name,min_z,max_z)
        assert manifold and volume>0 and all(p.normal.length>.99 for p in mesh.polygons),(mesh.name,manifold,volume)
        assert len(mesh.materials)>=3
        stats[mesh.name]={'triangles':len(mesh.loop_triangles),'signed_volume_m3':volume,
                          'bounds_z_m':[min_z,max_z],'materials':[m.name for m in mesh.materials],
                          'users':sum(1 for seat in seats.values() if seat.data==mesh),'manifold':manifold}
    measured=raycast(scene,seats)
    before=baseline['scenes'][scene.name]['visibility']
    for target in measured:
        current=set(measured[target]['all_obstructions'])
        old=set(before[target]['all_obstructions'])
        measured[target]['new_blocked']=sorted(current-old)
        measured[target]['new_clear']=sorted(old-current)
    result[scene.name]={'seats':len(seats),'max_position_m':origin_error,'max_forward_error':forward_error,
        'camera_eyes':cameras,'max_support_gap_m':max_gap,'overlapping_footprints':overlaps,
        'chair_meshes':stats,'visibility':measured}
    print(scene.name,{k:(v['clear'],v['obstructed'],v['new_blocked']) for k,v in measured.items()},flush=True)
(out/'verification-3d03.json').write_text(json.dumps({'stage_dimensions_m':dims,'scenes':result,
    'source_sha256':manifest['source_sha256']},ensure_ascii=False,indent=2),encoding='utf-8')
assert all(not ray['new_blocked'] for s in result.values() for ray in s['visibility'].values())
print('PASS 3D.03: reopened, exact mapping, both chair constructions, floor mounts, camera eyes, no new blocked rays.')

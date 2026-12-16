"""Reopen the review master and audit references, cameras, geometry and sightlines."""
from collections import Counter, defaultdict
import hashlib
import json
import math
from pathlib import Path
import runpy
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

sys.dont_write_bytecode=True
out=Path(__file__).resolve().parent
v4=out.parent/'realistic-arena-v4'
v3=out.parent/'realistic-arena-v3'
v2=out.parent/'realistic-arena-v2'
sys.path.insert(0,str(v4))
sys.path.insert(0,str(out))
from audit import full_arena_bound, inherited
from framing import DETAILS, chair_extent

manifest=json.loads((out/'review-manifest.json').read_text(encoding='utf-8'))
reference=json.loads((out/'inherited-3d04.json').read_text(encoding='utf-8'))
baseline=json.loads((v4/'verification-3d04.json').read_text(encoding='utf-8'))
layout={row['id']:row for row in json.loads((v3/'layout.json').read_text(encoding='utf-8'))}
rays=runpy.run_path(str(v2/'review.py'))['rays']
assert Path(bpy.data.filepath).name=='stageview-master-review-v1.blend'
assert bpy.context.scene.name=='01 | Booking Overview'
for path in (v4/'StageView-3D04.blend',out/'StageView-3D04.backup.blend'):
    assert hashlib.sha256(path.read_bytes()).hexdigest()==manifest['source_sha256']
assert len(layout)==1200 and len(bpy.data.scenes)==2 and len(manifest['cameras'])==28
assert manifest['status']=='pending owner review'
expected=Counter({'vip-floor':240,'premium-floor':360,'left-grandstand':200,
                  'right-grandstand':200,'rear-grandstand':200})
moved=set(manifest['moved_to_interior_only'])

def xyz(pos):
    return Vector((pos[0],-pos[2],pos[1]))

def deck_bvh(scene):
    deps=bpy.context.evaluated_depsgraph_get()
    vertices,faces=[],[]
    for obj in scene.objects:
        if not obj.name.startswith(('Arena floor / seats at datum','Tier ')):
            continue
        evaluated=obj.evaluated_get(deps)
        mesh=evaluated.to_mesh()
        start=len(vertices)
        vertices.extend(obj.matrix_world@v.co for v in mesh.vertices)
        faces.extend(tuple(start+i for i in face.vertices) for face in mesh.polygons)
        evaluated.to_mesh_clear()
    return BVHTree.FromPolygons(vertices,faces)

def footprints(seats):
    index=KDTree(len(seats))
    boxes=[]
    for i,o in enumerate(seats):
        index.insert(o.matrix_world.translation,i)
        q=o.matrix_world.to_quaternion()
        axes=[(q@Vector(v)).xy.normalized() for v in ((1,0,0),(0,1,0))]
        points=[(o.matrix_world@Vector(p)).xy for p in o.bound_box]
        boxes.append((axes,points))
    index.balance()
    overlaps=[]
    for i,o in enumerate(seats):
        a,p=boxes[i]
        for position,j,_ in index.find_range(o.matrix_world.translation,1):
            if j<=i or abs(position.z-o.matrix_world.translation.z)>=.846:
                continue
            b,q=boxes[j]
            separated=False
            for axis in a+b:
                x,y=[v.dot(axis) for v in p],[v.dot(axis) for v in q]
                if max(x)<=min(y)+.001 or max(y)<=min(x)+.001:
                    separated=True
                    break
            if not separated: overlaps.append([o.name,seats[j].name])
    return overlaps

def geometry(scene,history):
    duplicates=defaultdict(list)
    unique={}
    for obj in scene.objects:
        if obj.type!='MESH': continue
        mesh=obj.data
        unique[mesh.name]=mesh
        identity=history['meshes'][mesh.name]
        key=(identity,tuple(round(x,6) for x in history['objects'][obj.name]['matrix']),
             tuple(s.material.name if s.material else '' for s in obj.material_slots))
        duplicates[key].append(obj.name)
    faces=0
    flat=[]
    absent_uv=[]
    invalid_uv=[]
    for mesh in unique.values():
        faces+=len(mesh.polygons)
        for polygon in mesh.polygons:
            if polygon.area<1e-11 or polygon.normal.length<.99:
                flat.append([mesh.name,polygon.index])
        mapped=any(mat is not None and ('sv04_repeat_m' in mat or mat.name.startswith('LED panels ·'))
                   for mat in mesh.materials)
        if mapped:
            uv=mesh.uv_layers.active
            if uv is None or len(uv.uv)!=len(mesh.loops):
                absent_uv.append(mesh.name)
            elif any(not math.isfinite(n) for corner in uv.uv for n in corner.vector):
                invalid_uv.append(mesh.name)
    return {'unique_meshes':len(unique),'unique_mesh_faces':faces,
            'coincident_identical_objects':[v for v in duplicates.values() if len(v)>1],
            'degenerate_face_or_invalid_normal':flat,'missing_or_short_uv':absent_uv,
            'nonfinite_uv':invalid_uv}

def manifold(names):
    summary={}
    for name in names:
        mesh=bpy.data.meshes[name]
        obj=bmesh.new()
        obj.from_mesh(mesh)
        volume=obj.calc_volume(signed=True)
        issues=sum(not edge.is_manifold for edge in obj.edges)
        obj.free()
        summary[name]={'nonmanifold_edges':issues,'signed_volume_m3':volume}
    return summary

# Preserve inherited camera transforms while allowing review framing at 16:9.
report={}
for scene in bpy.data.scenes:
    bpy.context.window.scene=scene
    bpy.context.view_layer.update()
    before=reference[scene.name]
    current=inherited(scene)
    booking=scene.name=='01 | Booking Overview'
    missing=set(before['objects'])-set(current['objects'])
    assert missing==(moved if booking else set())
    for kind,values in before.items():
        for name,old in values.items():
            if kind=='objects' and name in missing: continue
            if kind=='meshes' and name not in current[kind]:
                assert all(o in missing for o,v in before['objects'].items() if v.get('mesh')==name)
                continue
            now=current[kind][name]
            if kind=='objects' and name=='TOP_VIEW':
                assert now['matrix']==old['matrix']
                assert now['camera'][:2]==old['camera'][:2] and now['camera'][3:]==old['camera'][3:]
            elif kind=='objects' and name in DETAILS:
                assert now['matrix']==old['matrix']
                assert now['camera'][0]==old['camera'][0] and now['camera'][2:]==old['camera'][2:]
            else:
                assert now==old,(scene.name,kind,name)
    assert scene.unit_settings.system=='METRIC'
    assert ('ROOF | Interior only' in scene.collection.children)==(not booking)
    assert ('INTERIOR | Enclosed arena' in scene.collection.children)==(not booking)
    seats={o['stageview_id']:o for o in scene.objects if 'stageview_id' in o}
    assert seats.keys()==layout.keys()
    if booking:
        for name,(_,seat_id) in DETAILS.items():
            assert chair_extent(scene,scene.objects[name],seats[seat_id])<=.446
    assert Counter(o['section_id'] for o in seats.values())==expected
    assert len({obj.data.as_pointer() for obj in seats.values()})==2

    max_pose,max_heading=0.,0.
    stage=Vector((0,27.5,2.95))
    facing=[]
    for sid,row in layout.items():
        obj=seats[sid]
        assert obj.name==sid and obj['section']==obj['section_id']==row['sectionId']
        assert obj['block_id']==row['blockId'] and row['eyeHeight']==1.2
        assert tuple(obj.scale)==(1,1,1)
        forward=obj.matrix_world.to_quaternion()@Vector((0,1,0))
        intended=Vector((-math.sin(row['rotationY']),math.cos(row['rotationY']),0))
        max_pose=max(max_pose,(obj.matrix_world.translation-xyz(row['position'])).length)
        max_heading=max(max_heading,(forward-intended).length)
        if forward.xy.dot((stage-obj.matrix_world.translation).xy)<=0:
            facing.append(sid)
    assert not facing and max_pose<1e-5 and max_heading<1e-6

    floor=deck_bvh(scene)
    mounting_rays=0
    gap_max=0.
    for obj in seats.values():
        stand=obj['section_id'].endswith('grandstand')
        offsets=((- .208,-.011),(.208,-.011)) if stand else tuple((s*.195,y) for s in (-1,1) for y in (-.158,.181))
        for x,y in offsets:
            position=obj.matrix_world@Vector((x,y,.06))
            hit,_,_,distance=floor.ray_cast(position,Vector((0,0,-1)),.087)
            assert hit is not None,(obj.name,x,y)
            gap=abs(distance-.06)
            assert gap<.013,(obj.name,gap)
            gap_max=max(gap_max,gap)
            mounting_rays+=1
    overlap=footprints(list(seats.values()))
    assert not overlap
    geometry_report=geometry(scene,current)
    chair_names=sorted({o.data.name for o in seats.values()})
    shell_names=[scene.objects[n].data.name for n in ('Rounded concrete foundation','Stage deck','Runway','Thrust platform')]
    shells=manifold(chair_names+shell_names)
    assert all(item['nonmanifold_edges']==0 and item['signed_volume_m3']>0 for item in shells.values())

    camera_checks={}
    depsgraph=bpy.context.evaluated_depsgraph_get()
    for name,spec in manifest['cameras'].items():
        if spec['scene'] != scene.name:
            continue
        camera=scene.objects[name]
        sid=spec['seat_id']
        if sid:
            row=layout[sid]
            position=camera.matrix_world.translation
            fov=math.degrees(2*math.atan(camera.data.sensor_height/(2*camera.data.lens)))
            assert (position-xyz(row['eyePosition'])).length<1e-5 and abs(fov-65)<.001
            assert camera.get('seat_id')==sid
            for direction in ((1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)):
                assert not scene.ray_cast(depsgraph,position,Vector(direction),distance=.045)[0],name
            if spec['group'] in ('pov','edge'):
                direct=camera.matrix_world.to_quaternion()@Vector((0,0,-1))
                assert direct.dot((stage-position).normalized())>.99999,name
        elif spec['group']=='overview':
            assert all(.05<=p.x<=.95 and .05<=p.y<=.95 for p in full_arena_bound(scene,camera)),name
        camera_checks[name]=spec
    result=rays(scene,seats)
    for name,item in result.items():
        old=baseline['scenes'][scene.name]['visibility'][name]
        item['new_blocked']=sorted(set(item['all_obstructions'])-set(old['all_obstructions']))
        item['no_longer_blocked']=sorted(set(old['all_obstructions'])-set(item['all_obstructions']))
        assert all(item['known_seats'][sid]['by']==old['known_seats'][sid]['by'] for sid in item['known_seats'])
    report[scene.name]={'sections':dict(expected),'seats':1200,'max_position_m':max_pose,'max_facing_vector_error':max_heading,
        'mounting_rays':mounting_rays,'max_support_gap_m':gap_max,'overlapping_footprints':overlap,'geometry':geometry_report,
        'closed_shells':shells,'camera_checks':camera_checks,'visibility':result}
    print(scene.name,{key:(v['clear'],v['obstructed'],v['new_blocked']) for key,v in result.items()},flush=True)

images=[{'name':im.name,'size':list(im.size),'bytes':im.packed_file.size} for im in bpy.data.images if im.packed_file]
assert len(images)==52 and not any(im.source in ('FILE','TILED','SEQUENCE','MOVIE') and not im.packed_file for im in bpy.data.images)
assert not bpy.data.libraries
(out/'verification-3d05.json').write_text(json.dumps({'scenes':report,'packed_images':images,
    'master_sha256':hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest(),
    'source_sha256':manifest['source_sha256']},ensure_ascii=False,indent=2),encoding='utf-8')
assert all(not ray['new_blocked'] and not ray['no_longer_blocked'] for s in report.values() for ray in s['visibility'].values())
print('PASS read-only source / both scenes / seats / review cameras / images / sightlines.')

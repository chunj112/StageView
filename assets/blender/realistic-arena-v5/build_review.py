"""Build a review-only Blender master from the saved, read-only 3D.04 file."""
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode=True
folder=Path(__file__).resolve().parent
v4=folder.parent/'realistic-arena-v4'
sys.path.insert(0,str(v4))
sys.path.insert(0,str(folder))
from audit import fit_cutaway, inherited
from framing import DETAILS, fit_detail

base=Path(bpy.data.filepath).resolve()
assert base==v4/'StageView-3D04.blend'
source_hash=hashlib.sha256(base.read_bytes()).hexdigest()
assert hashlib.sha256((folder/'StageView-3D04.backup.blend').read_bytes()).hexdigest()==source_hash
booking=bpy.data.scenes['01 | Booking Overview']
concert=bpy.data.scenes['02 | Concert Interior']
reference={}
for scene in (booking,concert):
    bpy.context.window.scene=scene
    bpy.context.view_layer.update()
    reference[scene.name]=inherited(scene)
bpy.context.window.scene=booking
seats={obj['stageview_id']:obj for obj in booking.objects if 'stageview_id' in obj}
assert len(seats)==1200
roof=bpy.data.collections['ROOF | Interior only']
cameras=bpy.data.collections['06 | Review cameras']
rig=bpy.data.collections['TRUSS']

def subgroup(parent,name):
    col=bpy.data.collections.new(name)
    parent.children.link(col)
    return col

drops=subgroup(roof,'ROOF | Upper rig drops')
moved=[]
for obj in list(rig.objects):
    if obj.name.startswith(('Rig suspension cable','Rated hanger plate')):
        drops.objects.link(obj)
        rig.objects.unlink(obj)
        moved.append(obj.name)
assert len(moved)==14
assert all(name in concert.objects and name not in booking.objects for name in moved)

review=subgroup(cameras,'REVIEW | 3D.05 camera set')
groups={key:subgroup(review,title) for key,title in (
    ('overview','01 | Overview'),('detail','02 | Detail'),('pov','03 | Seat viewpoints'),
    ('look','04 | Look around'),('edge','05 | Sightline evidence'))}
registry={}
outputs=[]

def register(obj,group,scene):
    group_col=groups[group]
    group_col.objects.link(obj)
    registry[obj.name]={'group':group,'scene':scene.name,'lighting':'Booking Mode' if scene==booking else 'Concert Mode',
                        'seat_id':obj.get('seat_id'),'fov_y':65 if obj.get('seat_id') else None}
    return obj

def link_existing(name,group,scene,alias=None):
    old=bpy.data.objects[name]
    if alias:
        obj=old.copy()
        obj.data=old.data.copy()
        obj.name=alias
    else:
        obj=old
    return register(obj,group,scene)

def camera(name,group,scene,point,target,*,lens=33,ortho=None,sid=None):
    data=bpy.data.cameras.new(name)
    data.lens,data.clip_start,data.clip_end=lens,.045,420
    if ortho:
        data.type='ORTHO'
        data.ortho_scale=ortho
    if sid:
        data.sensor_fit='VERTICAL'
        data.lens=data.sensor_height/(2*math.tan(math.radians(65)/2))
    camera=bpy.data.objects.new(name,data)
    register(camera,group,scene)
    camera.location=point
    camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
    if sid:
        camera['seat_id']=sid
        registry[name].update(seat_id=sid,fov_y=65)
    return camera

def seat_camera(name,sid,group='pov',target=(0,27.5,2.95)):
    point=seats[sid].matrix_world.translation+Vector((0,0,1.2))
    return camera(name,group,concert,point,target,sid=sid)

def take(key,name):
    outputs.append({'id':key,'camera':name,**registry[name]})

iso=link_existing('ARENA_OVERVIEW','overview',booking,'DEFAULT_OVERVIEW')
link_existing('TOP_VIEW','overview',booking)
alternate=[]
for name,point in (
    ('FRONT_OVERVIEW',(0,-105,109)),('REAR_OVERVIEW',(0,103,118)),
    ('LEFT_OVERVIEW',(-106,-18,112)),('RIGHT_OVERVIEW',(106,-18,112))):
    alternate.append(camera(name,'overview',booking,point,(0,1,2),ortho=123))
for name,scene in [('STAGE_CLOSEUP',concert),('FLOOR_SEAT_CLOSEUP',booking),('GRANDSTAND_SEAT_CLOSEUP',booking)]:
    link_existing(name,'detail',scene)
camera('TRUSS_CLOSEUP','detail',concert,(10.7,24.4,9.25),(0,31.06,10.22),lens=35)
camera('AUDIO_CLOSEUP','detail',concert,(15.2,20.8,8.25),(12.2,29,7.62),lens=45)
camera('CEILING_CLOSEUP','detail',concert,(6.2,-10.2,12.65),(0,8.6,16.85),lens=29)
for name,sid in (
    ('VIP_FRONT','vip-floor-A-1-9'),('VIP_MIDDLE','vip-floor-B-4-7'),
    ('PREMIUM_FRONT','premium-floor-B-1-5'),('PREMIUM_REAR','premium-floor-B-12-5'),
    ('LEFT_LOW','left-grandstand-C-1-6'),('LEFT_HIGH','left-grandstand-C-5-6'),
    ('RIGHT_LOW','right-grandstand-B-1-5'),('RIGHT_HIGH','right-grandstand-B-5-5'),
    ('REAR_LOW','rear-grandstand-B-1-8'),('REAR_HIGH','rear-grandstand-B-5-8')):
    seat_camera(name,sid)
sid='premium-floor-B-6-5'
loc=seats[sid].matrix_world.translation
seat_camera('LOOK_LEFT',sid,'look',(loc.x-28,loc.y,loc.z+1.20))
seat_camera('LOOK_RIGHT',sid,'look',(loc.x+28,loc.y,loc.z+1.20))
seat_camera('LOOK_BACK',sid,'look',(loc.x,loc.y-28,loc.z+1.20))
seat_camera('LOOK_UP','rear-grandstand-C-3-3','look',(0,1,16.9))
for name in ('REAR_EDGE_A','REAR_EDGE_D'):
    link_existing(name,'edge',concert)

for key,name in (
    ('01-top','TOP_VIEW'),('02-overview','DEFAULT_OVERVIEW'),('03-side','LEFT_OVERVIEW'),
    ('04-stage','STAGE_CLOSEUP'),('05-floor-seat','FLOOR_SEAT_CLOSEUP'),
    ('06-grandstand-seat','GRANDSTAND_SEAT_CLOSEUP'),('07-ceiling','LOOK_UP'),
    ('08-vip','VIP_FRONT'),('09-premium','PREMIUM_REAR'),('10-left','LEFT_LOW'),
    ('11-right','RIGHT_HIGH'),('12-rear','REAR_HIGH'),('13-look-left','LOOK_LEFT'),
    ('14-look-right','LOOK_RIGHT'),('15-look-back','LOOK_BACK'),
    ('16-rear-edge-a','REAR_EDGE_A'),('17-rear-edge-d','REAR_EDGE_D')):
    take(key,name)

for scene in (booking,concert):
    scene.render.resolution_x,scene.render.resolution_y=1920,1080
    scene.render.resolution_percentage=100
    scene.render.filepath='//../../../docs/renders/3d05/'
    scene['review_status']='Pending owner review'
booking.camera=iso
concert.camera=bpy.data.objects['VIP_FRONT']
bpy.context.window.scene=booking
bpy.context.view_layer.update()
for obj in [iso,bpy.data.objects['TOP_VIEW'],*alternate]:
    fit_cutaway(booking,obj)
for name,(_,seat_id) in DETAILS.items():
    fit_detail(booking,bpy.data.objects[name],seats[seat_id])
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.region_3d.view_perspective='CAMERA'
            space.overlay.show_overlays=False
            space.shading.color_type='MATERIAL'
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
destination=folder/'stageview-master-review-v1.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(destination),compress=True)
assert hashlib.sha256(base.read_bytes()).hexdigest()==source_hash
(folder/'inherited-3d04.json').write_text(json.dumps(reference,separators=(',',':')),encoding='utf-8')
(folder/'review-manifest.json').write_text(json.dumps({'source_sha256':source_hash,
    'status':'pending owner review','moved_to_interior_only':sorted(moved),
    'cameras':registry,'renders':outputs},ensure_ascii=False,indent=2),encoding='utf-8')

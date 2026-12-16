"""Apply materials and light to a new StageView 3D.04, preserving inherited geometry and cameras."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode=True
HERE=Path(__file__).resolve().parent
sys.path[:0]=[str(HERE),str(HERE.parent/'realistic-arena-v3')]
from audit import fit_cutaway, inherited
from materials import meter_uvs, prepare_surfaces
from mesh_parts import box, material, tube

parser=argparse.ArgumentParser()
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
out=args.output.resolve()
source=Path(bpy.data.filepath).resolve()
assert source.name=='StageView-3D03.blend'
source_hash=hashlib.sha256(source.read_bytes()).hexdigest()
assert hashlib.sha256((out/'StageView-3D03.backup.blend').read_bytes()).hexdigest()==source_hash
overview=bpy.data.scenes['01 | Booking Overview']
interior=bpy.data.scenes['02 | Concert Interior']
reference={}
for scene in (overview,interior):
    bpy.context.window.scene=scene
    bpy.context.view_layer.update()
    reference[scene.name]=inherited(scene)
bpy.context.window.scene=overview
root=bpy.data.collections['01 | Arena shell and concourse']
roof=bpy.data.collections['05 | Roof - enable for interior']
wall=bpy.data.collections['11 | Enclosed upper bowl']
roof.name='ROOF | Interior only'
wall.name='INTERIOR | Enclosed arena'
cameras=bpy.data.collections['06 | Review cameras']
layout=json.loads((HERE.parent/'realistic-arena-v3'/'layout.json').read_text(encoding='utf-8'))
seats={o['stageview_id']:o for o in overview.objects if 'stageview_id' in o}
assert {row['id'] for row in layout}==seats.keys() and len(layout)==1200
prepare_surfaces()
paint=bpy.data.materials['Wall paint · neutral mineral gray']
liner=bpy.data.materials['Wall acoustic liner · graphite']
ceiling=bpy.data.materials['Ceiling · sealed acoustic cassette']
metal=bpy.data.materials['Painted steel · satin graphite']
concrete=bpy.data.materials['Concrete · ash precast']
trim=bpy.data.materials['Brushed metal · satin aluminum']
gasket=bpy.data.materials['Rubber · safety and deck seams']
light_green=material('Exit panel · muted green',(.068,.28,.18),.74,0,.24)
letter=material('Wayfinding · warm off-white lettering',(.70,.71,.63),.81,0,.10)

def subgroup(parent,name):
    child=bpy.data.collections.new(name)
    parent.children.link(child)
    return child

def assign(obj,mat):
    if obj.data.materials:
        obj.data.materials[0]=mat
    else:
        obj.data.materials.append(mat)

for obj in wall.objects:
    if obj.name.startswith(('Long wall backing','End wall backing')):
        assign(obj,paint)
    if obj.name.startswith(('Perforated wall liner','End wall sound absorption')):
        assign(obj,liner)
for obj in roof.objects:
    if obj.name.startswith(('Suspended acoustic cassette','Closed ceiling weather deck')):
        assign(obj,ceiling)
    if obj.name.startswith(('Roof truss','Ceiling purlin','Exterior side post')):
        assign(obj,metal)

detail=subgroup(root,'ARCHITECTURE | Joints, doors and wayfinding')
structure=subgroup(wall,'INTERIOR | Portal and structure detail')
services=subgroup(roof,'ROOF | Acoustic suspension and service runs')

def sign(name,body,point,rotation,group,mat,size):
    data=bpy.data.curves.new(name,'FONT')
    data.body,data.size,data.align_x=body,size,'CENTER'
    data.extrude=.001
    data.materials.append(mat)
    obj=bpy.data.objects.new(name,data)
    group.objects.link(obj)
    obj.location,obj.rotation_euler=point,rotation
    return obj

for side in (-1,1):
    x=side*28.93
    yaw=math.pi/2 if side<0 else -math.pi/2
    for y,body in ((-23,'EXIT  03'),(-7,'EXIT  02'),(9,'EXIT  01'),(21,'EXIT  04')):
        for dy in (-.95,.95):
            box('Portal metal side trim',(x-side*.055,y+dy,2),(.13,.095,2.64),detail,metal,.008)
        box('Portal head trim',(x-side*.061,y,3.30),(.12,2.0,.10),detail,metal,.011)
        box('Flush exit backplate',(x-side*.13,y,3.125),(.055,.87,.23),detail,light_green,.009)
        sign('Exit legend',body,(x-side*.162,y,3.071),(math.pi/2,0,yaw),detail,letter,.137)
        box('Door lever plate',(x-side*.13,y+.29,1.48),(.052,.145,.093),detail,trim,.009)
    for y in (-33,-25,-17,-9,-1,7,15,23,31):
        box('Recessed concourse control joint',(side*28.07,y,.001),(.95,.023,.009),detail,gasket)
    for y in (-30,-18,-6,6,18,30):
        box('Column flange against wall',(side*29.255,y,9.95),(.26,.63,13.1),structure,metal,.021)
        box('Column foot protection',(side*29.06,y,.59),(.37,.76,1.17),structure,concrete,.025)
    for y,body in ((-26,'S-02  /  REAR'),(13,'S-01  /  FLOOR')):
        box('Concourse section plate',(side*28.96,y,3.175),(.072,1.98,.44),detail,metal,.018)
        sign('Concourse destination',body,(side*(28.96-.04),y,3.105),(math.pi/2,0,yaw),detail,letter,.19)
for x in (-10,-5,0,5,10):
    box('FOH access slab joint',(x,-36.25,.000),(1.8,.025,.008),detail,gasket)
for x in (-20.25,-9.0,2.25,13.5):
    box('Back gallery junction plate',(x,-30.05,3.20),(1.02,.036,.20),detail,metal,.012)
for x in (-22.2,22.2):
    for y in (-29,-17,-5,7,19,31):
        tube('Ceiling conduit',(x,y-5.9,16.92),(x,y+5.9,16.92),.074,services,metal)
        for yy in (y-4,y+4):
            tube('Ceiling conduit hanger',(x,yy,16.94),(x,yy,17.57),.031,services,trim)
for x in (-13.18,13.18):
    for y in (29.7,32.5):
        tube('Stage suspension safety drop',(x,y,15.73),(x,y,16.89),.045,services,metal)
for mesh in bpy.data.meshes:
    meter_uvs(mesh)

# Meter-scale assumptions stay inside the two camera profiles. Lights only are allowed to move.
for i,obj in enumerate(sorted((o for o in overview.objects if o.type=='LIGHT'),key=lambda o:o.name)):
    obj.data.energy=(22200,13800,11700,6800)[i]
    obj.data.color=((.92,.956,1), (1,.94,.86),(.96,.96,1),(.94,.97,1))[i]
    obj.data.size=(27,23,18,17)[i]
house=sorted((o for o in interior.objects if o.name.startswith('Concert house and stage fill')),key=lambda o:o.name)
for i,obj in enumerate(house):
    obj.data.energy=(4700,3400,4000,3800)[i]
    obj.data.color=((.83,.88,1),(.94,.94,1),(.94,.90,.94),(.60,.72,1))[i]
for obj in interior.objects:
    if obj.name.startswith('Ceiling and service bounce'):
        obj.data.energy=1250
        obj.data.color=(.80,.88,1)
    if obj.name.startswith('3D.03 profile fixture test'):
        obj.data.energy=2600
        obj.data.color=(.80,.84,1)
        obj.data.spot_blend=.65

def aim(obj,point):
    obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()

for i,obj in enumerate(sorted((o for o in interior.objects if o.name.startswith('Rig spot')),key=lambda o:o.location.x)):
    x=obj.location.x
    obj.data.energy=(5100,5150,3850,3850,5150,5100)[i]
    obj.data.spot_blend=.53
    obj.data.spot_size=math.radians((32,29,34,34,29,32)[i])
    obj.data.color=((.35,.49,1),(.60,.39,1),(.78,.64,1),
                    (.72,.66,1),(.58,.39,1),(.37,.51,1))[i]
    aim(obj,(x*.63,27.6+(i%2)*1.4,1.59))

lights=bpy.data.collections['10 | Concert luminaires']
def accent(name,point,target,power,color,angle):
    data=bpy.data.lights.new(name,'SPOT')
    data.energy,data.color,data.spot_size,data.spot_blend=power,color,math.radians(angle),.63
    data.shadow_soft_size=.19
    obj=bpy.data.objects.new(name,data)
    lights.objects.link(obj)
    obj.location=point
    aim(obj,target)
accent('Concert blue left shutter',(-8.25,26.4,9.4),(-5.7,31.9,2.8),3100,(.32,.55,1),32)
accent('Concert violet right shutter',(8.25,26.4,9.4),(6.0,31.9,2.8),3200,(.61,.30,1),31)
accent('Concert neutral key',(0,22.7,9.8),(0,27.75,2.7),2500,(1,.86,.76),38)

def review_camera(name,location,target,sid=None,ortho=None):
    data=bpy.data.cameras.new(name)
    data.clip_start,data.clip_end=.045,420
    if ortho:
        data.type='ORTHO'
        data.ortho_scale=ortho
    obj=bpy.data.objects.new(name,data)
    cameras.objects.link(obj)
    obj.location=location
    aim(obj,target)
    if sid:
        obj['seat_id']=sid
        data.sensor_fit='VERTICAL'
        data.lens=data.sensor_height/(2*math.tan(math.radians(65)/2))
    return obj

def seated(name,sid,target,kind):
    obj=review_camera(name,seats[sid].location+Vector((0,0,1.2)),target,sid)
    obj['review_mode']=kind
    return obj

near_top=review_camera('3D04 BOOKING NEAR TOP',(30,-32,119),(0,.2,1.8),ortho=110)
front=seated('3D04 VIP FRONT ROW','vip-floor-A-1-9',(0,27.5,2.95),'stage')
side=seated('3D04 SIDE LOOK','left-grandstand-B-3-10',(21,-7.8,1.55),'side')
back=seated('3D04 BACK LOOK','premium-floor-B-6-5',(0,-32,2.5),'back')
up=seated('3D04 CEILING LOOK','rear-grandstand-C-3-3',(0,1,16.9),'ceiling')
previous=json.loads((HERE.parent/'realistic-arena-v3'/'scene-manifest.json').read_text(encoding='utf-8'))
views=previous['views']+[
    {'id':key,'camera':camera.name,'scene':scene.name,'seat':camera.get('seat_id')}
    for key,camera,scene in (('13-near-top',near_top,overview),('14-side',side,interior),
          ('15-back',back,interior),('16-ceiling',up,interior),('17-vip-front',front,interior))]
for scene,exposure in ((overview,.14),(interior,.10)):
    scene['profile']='Neutral Booking' if scene==overview else 'Concert Blue / Violet'
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=exposure
    scene.render.engine='CYCLES'
    scene.cycles.samples=22
    scene.cycles.use_denoising=True
    scene.cycles.adaptive_threshold=.06
    scene.cycles.max_bounces=5
    scene.render.resolution_x,scene.render.resolution_y=960,665
    scene.render.resolution_percentage=100
    scene.render.filepath='//../../../docs/renders/3d04/'
bpy.context.window.scene=overview
bpy.context.view_layer.update()
fit_cutaway(overview,near_top)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'StageView-3D04.blend'),compress=True)
assert hashlib.sha256(source.read_bytes()).hexdigest()==source_hash
(out/'inherited-3d03.json').write_text(json.dumps(reference,separators=(',',':')),encoding='utf-8')
(out/'scene-manifest.json').write_text(json.dumps({'source_sha256':source_hash,'layout_seats':len(layout),
    'blender':bpy.app.version_string,'views':views},ensure_ascii=False,indent=2),encoding='utf-8')

"""Upgrade seating and concert equipment in a separate copy of the 3D.02 master."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from mesh_parts import box, join_parts, material, profiles, tube

parser=argparse.ArgumentParser()
parser.add_argument('--layout',type=Path,required=True)
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
source=Path(bpy.data.filepath).resolve()
out=args.output.resolve()
destination=out/'StageView-3D03.blend'
assert source.name=='StageView-3D02.blend' and source!=destination
baseline_hash=hashlib.sha256(source.read_bytes()).hexdigest()
assert hashlib.sha256((out/'StageView-3D02.backup.blend').read_bytes()).hexdigest()==baseline_hash
layout={row['id']:row for row in json.loads(args.layout.read_text(encoding='utf-8'))}
overview=bpy.data.scenes['01 | Booking Overview']
interior=bpy.data.scenes['02 | Concert Interior']
bpy.context.window.scene=overview
bpy.context.view_layer.update()
seats={o['stageview_id']:o for o in overview.objects if 'stageview_id' in o}
assert len(layout)==1200 and seats.keys()==layout.keys()
stage=bpy.data.collections['04 | End stage']
seating=bpy.data.collections['03 | Seating (1,200 linked meshes)']
cameras=bpy.data.collections['06 | Review cameras']

def subgroup(parent,name):
    group=bpy.data.collections.new(name)
    parent.children.link(group)
    return group

def move(obj,source_group,target_group):
    target_group.objects.link(obj)
    source_group.objects.unlink(obj)

floor_group=subgroup(seating,'FLOOR_SEATS')
grand_group=subgroup(seating,'GRANDSTAND_SEATS')
for group in list(seating.children):
    if group in (floor_group,grand_group):
        continue
    parent=floor_group if group.name.endswith('-floor') else grand_group
    parent.children.link(group)
    seating.children.unlink(group)
for obj in list(seating.objects):
    if obj.name.startswith('Chair instances |'):
        move(obj,seating,floor_group if obj.name.endswith('-floor') else grand_group)

groups={name:subgroup(stage,name) for name in ('MAIN_STAGE','LED_SCREENS','TRUSS','AUDIO_SYSTEM',
                                                'LIGHTING_FIXTURES','BACKSTAGE')}
for obj in list(stage.objects):
    name=obj.name.lower()
    if 'truss' in name: key='TRUSS'
    elif ('led' in name and 'diffuser' not in name) or 'imag' in name: key='LED_SCREENS'
    elif any(token in name for token in ('speaker','line array','line-array','subwoofer','sub ','wedge','array end')):
        key='AUDIO_SYSTEM'
    elif any(token in name for token in ('moving head','wash ','optical')): key='LIGHTING_FIXTURES'
    elif 'flight case' in name or 'backstage' in name: key='BACKSTAGE'
    else: key='MAIN_STAGE'
    move(obj,stage,groups[key])
shell=bpy.data.collections['01 | Arena shell and concourse']
foh=subgroup(shell,'FOH')
for obj in list(shell.objects):
    if obj.name.startswith('FOH'): move(obj,shell,foh)

navy=bpy.data.materials['Injection-molded deep navy']
fabric=bpy.data.materials['Woven seat upholstery']
steel=bpy.data.materials['Gunmetal powder-coated steel']
rail=bpy.data.materials['Satin aluminum railing']
plate=bpy.data.materials['Cement-gray underside slab']
charcoal=material('Floor · carbon shell',(.026,.039,.048),.55)
stitch=material('Floor · recessed charcoal welt',(.032,.052,.066),.86)
pivot=material('Seat · anodized hinge',(.102,.123,.135),.40,.66)
rubber=material('Floor · rubber glides',(.021,.025,.028),.91)
grand_trim=material('Stand · textured back insert',(.039,.069,.089),.78)
dark=bpy.data.materials['Graphite loudspeaker enclosure']
grille=bpy.data.materials['Perforated loudspeaker steel']
screen_frame=bpy.data.materials['Powder-coated LED surround']
fixture_lens=bpy.data.materials['Neutral fixture diffuser']
lens=material('Fixture · cool optical glass',(.35,.47,.63),.24,.1,.34)
amber=material('Fixture · warm footlight glass',(.48,.30,.16),.35,.04,.65)
snare=material('Stage · safety gasket',(.033,.034,.035),.82)

def chair_data(grand):
    g=grand_group if grand else floor_group
    if grand:
        back=[(.432,.164,-.153,.039,0),(.53,.246,-.173,.049,-.006),
              (.665,.242,-.173,.053,-.010),(.786,.205,-.153,.051,-.023),(.846,.148,-.130,.037,-.018)]
        parts=[profiles('Stand curved outer shell',back,g,navy,.042),
               profiles('Stand molded back insert',[(.49,.132,-.131,.032,0),(.58,.194,-.142,.048,-.006),
                 (.71,.194,-.126,.053,-.013),(.790,.121,-.111,.036,-.014)],g,grand_trim,.025),
               profiles('Stand folding seat pan',[(.448,.185,-.121,.021,-.006),(.445,.238,-.047,.01,-.01),
                 (.439,.241,.229,-.018,-.012),(.436,.189,.283,-.019,-.01)],g,navy,.067,True)]
        for sign in (-1,1):
            x=sign*.208
            parts += [box('Anchor plate',(x,-.011,.019),(.119,.308,.038),g,steel,.015),
                      tube('Stand cantilever',(x,-.09,.034),(sign*.248,-.115,.548),.064,g,steel),
                      tube('Fold-up hinge',(sign*.222,-.111,.402),(sign*.274,-.111,.402),.082,g,pivot),
                      box('Stand arm cap',(sign*.263,.020,.571),(.057,.277,.041),g,navy,.016)]
            for y in (-.109,.093):
                parts.append(tube('Anchor bolt',(x,y,.038),(x,y,.049),.019,g,pivot,6))
        name='StageView 3D.03 | Fixed folding stand chair'
    else:
        back=[(.435,.157,-.142,.036,0),(.520,.217,-.160,.049,-.009),(.663,.221,-.154,.056,-.011),
              (.790,.189,-.145,.051,-.021),(.845,.137,-.118,.043,-.018)]
        parts=[profiles('Floor molded back frame',back,g,charcoal,.049),
               profiles('Floor upholstered welt',[(.478,.140,-.116,.033,0),(.556,.196,-.136,.048,-.006),
                  (.686,.195,-.121,.052,-.011),(.793,.122,-.100,.035,-.017)],g,stitch,.022),
               profiles('Floor upholstered back',[(.492,.130,-.101,.031,0),(.56,.183,-.118,.042,-.007),
                  (.685,.183,-.103,.048,-.010),(.781,.111,-.084,.032,-.015)],g,fabric,.035),
               profiles('Floor seat frame',[(.399,.175,-.12,.025,-.006),(.420,.223,-.046,.01,-.008),
                  (.420,.224,.222,-.016,-.010),(.411,.167,.275,-.017,-.008)],g,charcoal,.047,True),
               profiles('Floor curved seat cushion',[(.459,.165,-.110,.023,-.003),(.479,.206,-.036,.01,-.010),
                  (.474,.206,.204,-.014,-.012),(.450,.157,.269,-.014,-.006)],g,fabric,.048,True)]
        for sign in (-1,1):
            x=sign*.195
            parts += [tube('Tapered front leg',(x,.181,.018),(sign*.173,.160,.405),.043,g,steel),
                      tube('Rear frame leg',(x,-.158,.018),(sign*.199,-.110,.518),.048,g,steel),
                      tube('Stacking crossmember',(x,-.13,.177),(x,.168,.177),.026,g,steel),
                      tube('Arm support',(sign*.189,.124,.414),(sign*.223,.108,.56),.028,g,pivot),
                      box('Floor arm pad',(sign*.234,.022,.574),(.058,.278,.042),g,charcoal,.018)]
            for y in (-.158,.181):
                parts.append(tube('Non-marking glide',(x,y,0),(x,y,.026),.057,g,rubber))
        name='StageView 3D.03 | Upholstered event floor chair'
    return join_parts(parts,name)

floor_mesh=chair_data(False)
grand_mesh=chair_data(True)
for sid,obj in seats.items():
    row=layout[sid]
    obj.data=floor_mesh if row['sectionId'].endswith('-floor') else grand_mesh
    obj['section_id']=row['sectionId']
    obj['block_id']=row['blockId']

# All rig and screen additions attach to the existing concert footprint.
led=groups['LED_SCREENS']
for sign in (-1,1):
    x=sign*8.30
    box('Main LED side extrusion',(x,34.27,5.85),(.15,.25,7.76),led,screen_frame,.020)
    x=sign*10.37
    for dx in (-1.12,1.12):
        box('IMAG side extrusion',(x+dx,33.61,5.45),(.11,.17,5.44),led,screen_frame,.014)
    for z in (2.76,8.14):
        box('IMAG end extrusion',(x,33.62,z),(2.35,.18,.105),led,screen_frame,.012)
    for dz in (-.92,.92):
        box('IMAG cabinet seam',(x,33.551,5.45+dz),(2.19,.014,.015),led,screen_frame)
    for dx in (-.74,.74):
        tube('IMAG rear upright',(x+dx,34.06,3),(x+dx,34.06,8.52),.082,led,steel)
        tube('IMAG rear diagonal',(x+dx,34.06,3.2),(x+dx,34.77,2.0),.066,led,steel)
for x in (-6.9,-3.45,0,3.45,6.9):
    tube('Main wall rear support',(x,35.15,1.56),(x,35.15,9.86),.104,led,steel)
    tube('Main wall rear brace',(x,35.18,6.43),(x,36.36,1.57),.071,led,steel)

rig=groups['TRUSS']
for sign in (-1,1):
    x=sign*13.18
    box('Tower baseplate',(x,31.28,.108),(.92,.91,.216),rig,steel,.029)
    offsets=((- .27,-.27),(.27,-.27),(.27,.27),(-.27,.27))
    for dx,dy in offsets: tube('Tower chord',(x+dx,31.28+dy,.21),(x+dx,31.28+dy,11.08),.095,rig,rail)
    for level in range(8):
        z=.22+1.34*level
        for face,(a,b) in enumerate(zip(offsets,offsets[1:]+offsets[:1])):
            p=(x+a[0],31.28+a[1],z)
            q=(x+b[0],31.28+b[1],z)
            tube('Tower horizontal brace',p,q,.048,rig,steel)
            tube('Tower diagonal',p,(q[0],q[1],z+1.34),.051,rig,steel)
        for dx,dy in offsets:
            tube('Chord coupler',(x+dx,31.28+dy,z+.55),(x+dx,31.28+dy,z+.68),.119,rig,rail)
for x in (-12,-8,-4,0,4,8,12):
    for z in (10.8,11.45):
        tube('Overhead cross tie',(x,30.95,z),(x,31.55,z),.071,rig,rail)
    tube('Overhead plan diagonal',(x-.55,30.95,11.45),(x+.55,31.55,11.45),.046,rig,steel)
    tube('Rig suspension cable',(x,31.24,11.47),(x,31.24,15.42),.023,rig,steel)
    box('Rated hanger plate',(x,31.24,11.51),(.22,.27,.095),rig,plate,.015)

audio=groups['AUDIO_SYSTEM']
for sign in (-1,1):
    x=sign*12.2
    box('Array flyframe saddle',(x,29.29,9.63),(1.22,.76,.12),audio,steel,.031)
    for dx in (-.55,.55):
        tube('Flyframe sling',(x+dx,29.24,9.65),(x,30.91,10.83),.032,audio,rail)
        for j in range(7):
            y,z=28.90-.055*j,9.17-.49*j
            tube('Array captive-link pin',(x+dx-sign*.029,y+.28,z-.126),(x+dx+sign*.018,y+.28,z-.126),.066,audio,rail)
    for j in range(7):
        y,z=28.713-.055*j,9.17-.49*j
        for dx in (-.19,.19):
            tube('Array driver protective grille',(x+dx,y+.010,z),(x+dx,y-.007,z),.225,audio,grille,20)
    for j in range(3):
        x_sub=sign*(9.4+j*1.12)
        for dx in (-.28,.28):
            box('Sub reflex port',(x_sub+dx,23.547,.163),(.27,.035,.095),audio,dark,.018)
        box('Sub recessed side handle',(x_sub+sign*.516,24.055,.423),(.023,.29,.14),audio,steel,.018)
for x in (-6.6,-3.7,3.7,6.6):
    box('Monitor side socket plate',(x+.343,25.31,1.739),(.018,.139,.063),audio,steel,.011)

fixtures=groups['LIGHTING_FIXTURES']
for sign in (-1,1):
    for i in range(4):
        x=sign*(2.8+i*2.45)
        box('Moving-head clamp and base',(x,31.10,10.715),(.57,.40,.125),fixtures,dark,.031)
        tube('Moving-head horizontal pivot',(x-.36,31.0,10.40),(x+.36,31.0,10.40),.098,fixtures,steel)
        tube('Moving-head glass retaining ring',(x,30.715,10.225),(x,30.676,10.211),.213,fixtures,dark,20)
        tube('Moving-head objective',(x,30.676,10.211),(x,30.660,10.207),.173,fixtures,lens,22)
    for i in range(2):
        x=sign*(3.5+i*1.82)
        y=32.1
        box('Wash floor base',(x,y,1.615),(.41,.33,.13),fixtures,dark,.031)
        for dx in (-.20,.20):
            tube('Wash yoke arm',(x+dx,y,1.64),(x+dx,y,1.91),.049,fixtures,steel)
        tube('Wash body',(x,y+.10,2.02),(x,y-.115,1.915),.251,fixtures,steel,18)
        tube('Wash pivot shaft',(x-.219,y,1.94),(x+.219,y,1.94),.058,fixtures,dark)
        tube('Wash lens',(x,y-.107,1.921),(x,y-.142,1.903),.205,fixtures,fixture_lens,20)
    for y in (19.2,22.2):
        x=sign*1.655
        box('Recessed runway footlight body',(x,y,1.558),(.137,.37,.023),fixtures,screen_frame,.009)
        box('Runway footlight diffuser',(x,y,1.572),(.084,.273,.011),fixtures,amber,.004)
for x in (-5.45,-2.7,2.7,5.45):
    box('LED bar overhead housing',(x,31.42,10.66),(1.18,.108,.107),fixtures,dark,.022)
    for dx in (-.46,-.23,0,.23,.46):
        box('LED bar pixel lens',(x+dx,31.359,10.661),(.17,.016,.047),fixtures,lens,.006)
for x in (-8.1,8.1):
    box('Profile spot clamp',(x,31.65,11.06),(.23,.19,.15),fixtures,dark,.021)
    tube('Profile spot yoke',(x-.20,31.55,10.84),(x+.20,31.55,10.84),.057,fixtures,steel)
    tube('Profile spot barrel',(x,31.72,10.94),(x,31.36,10.75),.29,fixtures,dark,16)
    tube('Profile spot objective',(x,31.37,10.755),(x,31.336,10.738),.207,fixtures,lens,22)

main=groups['MAIN_STAGE']
for sign in (-1,1):
    x=sign*12.0
    for j in range(4):
        box('Stage stair anti-slip toe',(sign*12.7,25.528-.55*j,1.524-.33*j),(1.36,.044,.019),main,snare,.006)
    for y in (26.05,28.35,30.65,32.95):
        box('Stage deck black seam cover',(x,y,1.553),(.118,1.9,.012),main,snare,.004)
    for xabs in (4.9,7.0,9.1,11.2):
        x=sign*xabs
        for dx in (-.966,.966):
            tube('Crowd barrier hinge post',(x+dx,23.216,.10),(x+dx,23.216,.965),.041,main,rail)

backstage=groups['BACKSTAGE']
for sign in (-1,1):
    x=sign*17.9
    for j in range(3):
        z=.38+j*.57
        for dx in (-.612,.612):
            box('Flight case aluminum edging',(x+dx,32.417,z),(.065,.028,.45),backstage,rail,.007)
        for dx in (-.24,.24):
            box('Flight case recessed latch',(x+dx,32.397,z+.118),(.115,.048,.072),backstage,pivot,.009)
    box('Backstage power distro rack',(sign*15.8,37.28,.87),(.78,.76,1.49),backstage,dark,.041)
    for z in (.35,.62,.89,1.16,1.43):
        box('Power distro patch panel',(sign*15.8,36.892,z),(.64,.043,.119),backstage,screen_frame,.009)

for i,x in enumerate((-2.6,0,2.6)):
    box('FOH console surface',(x,-33.53,1.067),(1.73,.53,.059),foh,dark,.018)
    for column in range(7):
        ky=x-.64+.14*column
        box('Console fader rail',(ky,-33.58,1.10),(.019,.22,.009),foh,rail,.003)
        box('Console fader cap',(ky,-33.60+.042*(column%3),1.112),(.056,.048,.023),foh,steel,.004)
        tube('Console encoder',(ky,-33.38,1.093),(ky,-33.38,1.129),.047,foh,grille)
    if i!=1:
        box('FOH rack case',(x,-34.12,.74),(.72,.71,.73),foh,dark,.030)
        for z in (.49,.62,.75,.88,.99):
            box('Rack module face',(x,-33.758,z),(.58,.027,.080),foh,steel,.007)
            box('Rack status LED',(x+.209,-33.739,z),(.026,.012,.016),foh,lens,.003)

def camera(name,p,t,lens_mm=36,seat=None):
    data=bpy.data.cameras.new(name)
    data.clip_start,data.clip_end,data.lens=.045,420,lens_mm
    obj=bpy.data.objects.new(name,data)
    cameras.objects.link(obj)
    obj.location=p
    obj.rotation_euler=(Vector(t)-obj.location).to_track_quat('-Z','Y').to_euler()
    if seat:
        data.sensor_fit='VERTICAL'
        data.lens=data.sensor_height/(2*math.tan(math.radians(65)/2))
        obj['seat_id']=seat
    return obj

def station(name,sid,target=(0,27.5,2.95)):
    return camera(name,seats[sid].location+Vector((0,0,1.2)),target,seat=sid)

def product_camera(name,sid,offset):
    seat=seats[sid]
    target=seat.location+Vector((0,0,.48))
    return camera(name,target+Vector(offset),target,34)

def renamed(old,name):
    obj=bpy.data.objects[old]
    obj.name=name
    return obj

views=[
    ('01-overview',renamed('01 · Overview','ARENA_OVERVIEW'),overview),
    ('02-top',renamed('02 · Top view','TOP_VIEW'),overview),
    ('03-floor-seat',product_camera('FLOOR_SEAT_CLOSEUP','premium-floor-A-1-1',(.46,1.55,.49)),overview),
    ('04-grandstand-seat',product_camera('GRANDSTAND_SEAT_CLOSEUP','left-grandstand-B-3-10',(1.24,.94,.60)),overview),
    ('05-stage',camera('STAGE_CLOSEUP',(16.8,12.8,7.47),(0,30.8,5.8),25),interior),
    ('06-vip',station('VIP_FIRST_PERSON','vip-floor-A-2-10'),interior),
    ('07-premium',station('PREMIUM_FIRST_PERSON','premium-floor-B-6-5'),interior),
    ('08-left',station('LEFT_GRANDSTAND','left-grandstand-C-3-6'),interior),
    ('09-right',station('RIGHT_GRANDSTAND','right-grandstand-B-3-5'),interior),
    ('10-rear',station('REAR_GRANDSTAND','rear-grandstand-B-5-8'),interior),
    ('11-rear-edge-a',station('REAR_EDGE_A','rear-grandstand-A-1-1'),interior),
    ('12-rear-edge-d',station('REAR_EDGE_D','rear-grandstand-D-1-10'),interior),
]
overview.camera=views[0][1]
interior.camera=views[5][1]
for scene in (overview,interior):
    scene.render.filepath='//../../../docs/renders/3d03/'
    scene['scope']='3D.03 seating and stage review, inherited StageView physical layout'
# Low energy test fills separate optics from the walls of the concert scene.
lights=bpy.data.collections['10 | Concert luminaires']
for x in (-8.1,8.1):
    data=bpy.data.lights.new('3D.03 profile fixture test','SPOT')
    data.energy,data.color,data.spot_size,data.spot_blend=920,(.91,.84,.76),math.radians(25),.64
    obj=bpy.data.objects.new(data.name,data)
    lights.objects.link(obj)
    obj.location=(x,31.32,10.73)
    obj.rotation_euler=(Vector((x*.73,26.0,1.58))-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.context.window.scene=overview
bpy.context.view_layer.update()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(destination),compress=True)
assert hashlib.sha256(source.read_bytes()).hexdigest()==baseline_hash
manifest={'source_sha256':baseline_hash,'layout_seats':1200,'blender':bpy.app.version_string,
          'views':[{'id':key,'camera':obj.name,'scene':scene.name,'seat':obj.get('seat_id')} for key,obj,scene in views]}
(out/'scene-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')

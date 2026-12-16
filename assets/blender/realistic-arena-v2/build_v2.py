
"""Build a separate Blender v2 from the open StageView 3D.01 project."""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from review import EYE, layout_audit, rays

parser = argparse.ArgumentParser()
parser.add_argument('--csv', type=Path, required=True)
parser.add_argument('--layout', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
OUT = args.output.resolve()
OUT.mkdir(parents=True, exist_ok=True)
source_path = Path(bpy.data.filepath).resolve()
destination = (OUT / 'StageView-3D02.blend').resolve()
assert source_path.name == 'StageView-3D01.blend' and destination != source_path
cutaway = bpy.context.scene
bpy.context.view_layer.update()
seats, layout_reference = layout_audit(cutaway, args.csv, args.layout)
baseline = rays(cutaway, seats)

shell, decks, chairs, stage, roof, cameras, old_lighting, signs = [
    next(c for c in cutaway.collection.children if c.name.startswith(f'{i:02d} |'))
    for i in range(1, 9)
]
cutaway.collection.children.unlink(roof)
cutaway.collection.children.unlink(old_lighting)
roof.hide_render = roof.hide_viewport = False
cutaway.name = '01 | Booking Overview'
interior = bpy.data.scenes.new('02 | Concert Interior')
interior.unit_settings.system = 'METRIC'
interior.unit_settings.length_unit = 'METERS'
for collection in (shell, decks, chairs, stage, cameras, signs, roof):
    interior.collection.children.link(collection)

def collection(scene, name):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    return group

overview_lighting = collection(cutaway, '09 | Booking luminaires')
concert_lighting = collection(interior, '10 | Concert luminaires')
interior_shell = collection(interior, '11 | Enclosed upper bowl')

def pbr(name, color, roughness, metallic=0, grain=None, emission=0, material=None):
    material = material or bpy.data.materials.new(name)
    material.name = name
    material.diffuse_color = (*color, 1)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Emission Color'].default_value = (*color, 1)
    shader.inputs['Emission Strength'].default_value = emission
    if grain:
        scale, distance, contrast = grain
        if metallic:
            geometry = nodes.new('ShaderNodeNewGeometry')
            coordinate = geometry.outputs['Position']
        else:
            coordinates = nodes.new('ShaderNodeTexCoord')
            coordinate = coordinates.outputs['Object']
        noise = nodes.new('ShaderNodeTexNoise')
        noise.name = 'Surface grain (meter scale)'
        noise.inputs['Scale'].default_value = scale
        noise.inputs['Detail'].default_value = 2
        links.new(coordinate, noise.inputs['Vector'])
        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Distance'].default_value = distance
        bump.inputs['Strength'].default_value = .28
        links.new(noise.outputs['Fac'], bump.inputs['Height'])
        links.new(bump.outputs['Normal'], shader.inputs['Normal'])
        if contrast:
            ramp = nodes.new('ShaderNodeValToRGB')
            ramp.color_ramp.elements[0].color = (*(v * (1 - contrast) for v in color), 1)
            ramp.color_ramp.elements[1].color = (*(v * (1 + contrast) for v in color), 1)
            links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
            links.new(ramp.outputs[0], shader.inputs['Base Color'])
    return material

def replace(old, name, color, rough, metal=0, grain=None, emit=0):
    return pbr(name, color, rough, metal, grain, emit, bpy.data.materials[old])

cladding = replace('Charcoal acoustic cladding', 'Charcoal acoustic panels', (.054,.061,.068), .79, 0, (38,.012,.23))
concrete = replace('Concrete | slate','Precast concrete · ash',(.174,.187,.193),.83,0,(12,.022,.29))
nosing = replace('Stair nosing','Anti-slip stair strip',(.365,.342,.29),.78,0,(65,.008,.10))
floor = replace('Graphite sealed event floor','Sealed graphite event floor',(.061,.073,.080),.47,0,(22,.008,.21))
navy = replace('Seat shell | deep navy','Injection-molded deep navy',(.020,.054,.087),.39,0,(165,.002,.12))
fabric = replace('Seat pad | navy upholstery','Woven seat upholstery',(.045,.096,.14),.81,0,(350,.0018,.16))
steel = replace('Powder-coated steel','Gunmetal powder-coated steel',(.071,.082,.089),.49,.62,(93,.002,.13))
rail = replace('Brushed rail','Satin aluminum railing',(.32,.334,.35),.36,.77,(130,.003,.12))
amber = replace('Warm concourse seam','Recessed amber aisle light',(.63,.278,.077),.43,.1,None,1.12)
old_led = replace('Main LED wall','LED standby panel',(.040,.067,.094),.63,.15)
frame = replace('LED frame','Powder-coated LED surround',(.031,.041,.047),.44,.46)
lens = replace('LED diffuser','Neutral fixture diffuser',(.58,.68,.79),.44,.10,None,1.55)
wayfinding = replace('Seat wayfinding','Warm white wayfinding',(.79,.80,.75),.60,0,None,.35)
stage_deck = pbr('Black phenolic stage decking',(.036,.033,.031),.66,0,(45,.010,.18))
stage_joint = pbr('Deck seams and safety rubber',(.020,.023,.024),.85,0,(90,.003,.12))
powder = pbr('Graphite loudspeaker enclosure',(.044,.049,.052),.48,.25,(100,.004,.14))
grille = pbr('Perforated loudspeaker steel',(.062,.072,.079),.64,.54,(145,.009,.27))
paper = pbr('Pale acoustical backing',(.149,.163,.17),.94,0,(17,.014,.19))
bronze = pbr('Brushed concourse trim',(.27,.16,.083),.42,.64,(90,.002,.16))
exit_sign = pbr('Backlit exit green',(.12,.43,.30),.64,0,None,.45)
plate = pbr('Cement-gray underside slab',(.095,.102,.109),.67,.08,(12,.007,.13))

def new_mesh(name, vertices, faces, group, material, bevel=0, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    data.materials.append(material)
    if bevel:
        mod = obj.modifiers.new('Manufacturing edge radius', 'BEVEL')
        mod.width, mod.segments = bevel, 2
        mod.harden_normals = True
    if smooth:
        for poly in data.polygons:
            poly.use_smooth = True
        normals = obj.modifiers.new('Corner-weighted normals', 'WEIGHTED_NORMAL')
        normals.keep_sharp = True
    return obj

CUBE_FACES = ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))

def box(name, location, dimensions, group, material, bevel=0, yaw=0):
    x,y,z = (d*.5 for d in dimensions)
    obj = new_mesh(name, [(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),
                          (-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],
                   CUBE_FACES, group, material, bevel)
    obj.location = location
    obj.rotation_euler.z = yaw
    return obj

def rod(name, a, b, diameter, group, material, sides=8):
    a, b = Vector(a), Vector(b)
    half = (b-a).length*.5
    vertices = [(diameter*.5*math.cos(math.tau*i/sides), diameter*.5*math.sin(math.tau*i/sides), z)
                for z in (-half,half) for i in range(sides)]
    faces = [tuple(range(sides-1,-1,-1)), tuple(range(sides,sides*2))]
    faces += [(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)]
    obj = new_mesh(name, vertices, faces, group, material, smooth=True)
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = (b-a).to_track_quat('Z','Y')
    obj.location = (a+b)*.5
    return obj

def label(body, location, group, material, size=.24, rotation=(0,0,0), align='CENTER'):
    data = bpy.data.curves.new(body, 'FONT')
    data.body, data.size, data.align_x = body, size, align
    data.materials.append(material)
    obj = bpy.data.objects.new(body, data)
    group.objects.link(obj)
    obj.location, obj.rotation_euler = location, rotation
    return obj

def seat_back(name, rows, group, material, thickness):
    # Horizontal sections curve towards the sitter at the outer edges.
    columns = (-1,-.76,-.39,0,.39,.76,1)
    front = [(u*width, setback+sweep*u*u, height+edge*u*u)
             for height,width,setback,sweep,edge in rows for u in columns]
    verts = front + [(x,y-thickness,z) for x,y,z in front]
    stride, total = len(columns), len(front)
    faces = []
    for r in range(len(rows)-1):
        for c in range(stride-1):
            i = r*stride+c
            quad = (i, i+stride, i+stride+1, i+1)
            faces.append(quad)
            faces.append(tuple(v+total for v in reversed(quad)))
    perimeter = list(range(stride)) + [r*stride+stride-1 for r in range(1,len(rows))]
    perimeter += list(range(total-2,total-stride-1,-1))
    perimeter += [r*stride for r in range(len(rows)-2,0,-1)]
    faces += [(a,b,b+total,a+total) for a,b in zip(perimeter,perimeter[1:]+perimeter[:1])]
    return new_mesh(name, verts, faces, group, material, .014, True)

def apply_mesh_objects(objects):
    for obj in objects:
        with bpy.context.temp_override(object=obj, active_object=obj):
            for mod in list(obj.modifiers):
                bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects: obj.select_set(True)
    root = objects[0]
    bpy.context.view_layer.objects.active = root
    bpy.ops.object.join()
    root.data.transform(root.matrix_world)
    return root

# Chair mounting points stay on the datum. The upper outer corners taper inward
# and forward to improve edge sightlines without moving the attached seats.
seat_parts = [
    seat_back('Contoured molded chair back',[(.43,.188,-.154,.054,0),(.53,.253,-.177,.057,-.008),
      (.68,.247,-.171,.063,-.016),(.80,.219,-.155,.060,-.025),(.858,.158,-.127,.052,-.017)],
      chairs,navy,.050),
    seat_back('Curved back upholstery',[(.49,.155,-.122,.048,0),(.57,.205,-.142,.050,-.007),
      (.70,.206,-.133,.050,-.010),(.785,.174,-.116,.044,-.014),(.810,.113,-.102,.039,-.016)],
      chairs,fabric,.029),
    box('Seat cushion with soft edge',(0,.092,.449),(.49,.410,.077),chairs,fabric,.031),
    box('Polymer seat pan',(0,.088,.399),(.504,.431,.055),chairs,navy,.021),
]
for side in (-1,1):
    x=.229*side
    seat_parts.extend([
        box('Floor-fixed cast foot',(x,.023,.021),(.133,.389,.041),chairs,steel,.014),
        rod('Tapered mount upright',(x,-.119,.04),(side*.259,-.134,.557),.066,chairs,steel,8),
        box('Replaceable arm pad',(side*.268,.039,.589),(.072,.316,.046),chairs,navy,.019),
        rod('Pan pivot housing',(side*.240,-.097,.381),(side*.270,-.097,.381),.080,chairs,steel,12)
    ])
chair = apply_mesh_objects(seat_parts)
chair_data = chair.data
chair_data.name = 'StageView | Contoured navy chair · linked geometry'
chair_groups={}
for section in sorted({item['section'] for item in seats.values()}):
    anchor=bpy.data.objects.new('Chair instances | '+section,None)
    chairs.objects.link(anchor)
    anchor.empty_display_size=.01
    chair_groups[section]=anchor
for item in seats.values():
    item.data = chair_data
    item.parent = chair_groups[item['section']]
bpy.data.objects.remove(chair, do_unlink=True)

# A narrow gallery and service panels give the stepped bowl a continuous edge.
for side in (-1,1):
    x=side*28.72
    box('Raised gallery cap',(x,-1.3,3.59),(1.06,47.7,.22),shell,concrete,.034)
    box('Gallery dark fascia',(side*28.29,-1.3,3.37),(.12,47.7,.29),shell,plate,.02)
    box('Amber gallery reveal',(side*28.20,-1.3,3.49),(.027,47.6,.045),shell,amber)
    for y in range(-24,24,4):
        box('Gallery framing pier',(x,y,1.73),(.51,.76,3.44),shell,concrete,.025)
    for y in (-23,-7,9,21):
        box('Recessed gallery portal',(side*29.02,y,2.0),(.12,1.84,2.62),shell,frame,.043)
        box('Access door sill',(side*28.8,y,.68),(.57,1.90,.12),shell,rail,.018)
        box('Exit panel enclosure',(side*28.93,y,3.15),(.16,.72,.23),shell,exit_sign,.016)
        label('EXIT',(side*28.83,y,3.077),signs,wayfinding,.14,
              (math.pi/2,0,math.pi/2 if side<0 else -math.pi/2))
    for y in range(-34,33,4):
        box('Concourse expansion joint',(side*27.9,y,.004),(1.36,.018,.012),shell,stage_joint)
for i in range(4):
    x=-14.3+i*9.54
    box('Rear concourse service bench',(x,-29.35,3.28),(7.45,.77,.34),shell,concrete,.026)
    box('Rear fascia identification plate',(x,-28.94,3.28),(.87,.014,.23),signs,frame,.011)
for sid, seat in seats.items():
    if seat['section'] not in ('left-grandstand','right-grandstand','rear-grandstand'):
        continue
    _, row, number = sid.rsplit('-',2)
    if number != '1':
        continue
    yaw = {'left-grandstand':-math.pi/2,'right-grandstand':math.pi/2,'rear-grandstand':0}[seat['section']]
    offset=Vector((-.33*math.cos(yaw),-.33*math.sin(yaw),.018))
    label(row,seat.location+offset,signs,wayfinding,.15,(0,0,yaw))
# Mix position is behind the rear section so it never changes a booked view.
box('FOH control floor',(0,-33.6,.31),(8.8,3.46,.62),shell,plate,.045)
box('FOH acoustic fascia',(0,-32.06,.81),(8.69,.13,1.0),shell,cladding,.04)
for x in (-2.6,0,2.6):
    box('FOH desk gantry',(x,-33.46,.99),(2.20,.66,.09),shell,steel,.023)
    for display in (-.6,.6):
        box('FOH screen frame',(x+display,-33.29,1.22),(.46,.17,.25),shell,frame,.024)
        box('FOH monitor glass',(x+display,-33.185,1.24),(.396,.025,.19),shell,old_led,.013)
label('FOH  /  TECHNICAL',(0,-35.86,.012),signs,wayfinding,.28)
for obj in list(stage.objects):
    if obj.name.startswith(('Stage deck','Runway','Thrust platform')):
        obj.data.materials[0]=stage_deck
    if obj.name.startswith('Stage apron trim'):
        obj.data.materials[0]=bronze
for x in range(-11,12):
    box('Stage panel expansion seam',(x*.96,28.82,1.554),(.014,8.40,.009),stage,stage_joint)
for y in (26.1,29.15,32.2):
    box('Stage cross join',(0,y,1.554),(23.15,.014,.009),stage,stage_joint)
for y in (16.1,17.8,19.5,21.2,22.9):
    box('Runway deck seam',(0,y,1.55),(3.35,.014,.009),stage,stage_joint)

def artwork():
    width,height = 512,256
    rgb=[]
    for y in range(height):
        v=y/(height-1)
        for x in range(width):
            u=x/(width-1)
            r=math.hypot((u-.5)*1.38,v-.50)
            ridge=math.exp(-45*abs(v-.43-.09*math.sin(u*11)-.047*math.sin(u*23)))
            folio=math.exp(-54*abs(r-.35))
            reflection=max(0,1-r*1.3)
            horizon=.53+.125*math.sin(u*8)+.027*math.cos(u*32)
            mountain=max(0,min(1,(horizon-v)*17))
            amber_band=math.exp(-32*abs(v-horizon))*max(0,.90-abs(u-.48))
            slit=(.68+.32*math.cos(x*math.pi/2))* (.89+.11*math.cos(y*math.pi/2))
            rgb.extend(((.026+.12*reflection+.38*amber_band+.12*folio+.097*mountain)*slit,
                        (.041+.14*reflection+.20*amber_band+.19*ridge+.041*mountain)*slit,
                        (.075+.22*reflection+.135*amber_band+.28*ridge+.11*folio)*slit,1))
    image=bpy.data.images.new('StageView · original terrain signal', width=width,height=height,alpha=False)
    image.colorspace_settings.name='sRGB'
    image.pixels.foreach_set(rgb)
    image.update()
    image.pack()
    material=pbr('Concert LED · original 512×256 artwork',(.075,.115,.163),.63,.09,None,1.42)
    shader=material.node_tree.nodes.get('Principled BSDF')
    tex=material.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image=image
    material.node_tree.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
    material.node_tree.links.new(tex.outputs['Color'],shader.inputs['Emission Color'])
    return material

def display(name,x,y,z,width,height,ma):
    obj=new_mesh(name,[(x-width/2,y,z-height/2),(x+width/2,y,z-height/2),
                      (x+width/2,y,z+height/2),(x-width/2,y,z+height/2)],
                [(0,1,2,3)],stage,ma)
    uv=obj.data.uv_layers.new(name='LED layout')
    for i,point in enumerate(((0,0),(1,0),(1,1),(0,1))): uv.data[i].uv=point
    return obj

led = artwork()
# A 6 cm overlay faces the room, with fine physical seams in front of it.
display('Main LED emitting face',0,34.255,5.85,16.43,7.55,led)
for x in range(-7,9):
    box('LED panel seam',(x,34.247,5.85),(.018,.012,7.55),stage,frame)
for z in (3.58,5.08,6.60,8.12):
    box('LED panel horizontal seam',(0,34.246,z),(16.43,.012,.017),stage,frame)
for side in (-1,1):
    display('Side IMAG face',side*10.37,33.565,5.45,2.16,5.23,led)
    x=side*12.2
    rod('Line array suspension chain',(x,29.29,9.48),(x,30.93,10.83),.055,stage,rail)
    for j in range(7):
        y,z=28.78-.055*j,9.17-.49*j
        for dx in (-.198,.198):
            rod('Line array recessed driver rim',(x+dx,y+.034,z),(x+dx,y-.014,z),.262,stage,powder,16)
            rod('Line array driver dust cap',(x+dx,y-.012,z),(x+dx,y-.035,z),.116,stage,grille,12)
        for dx in (-.46,.46):
            box('Array end cheek',(x+dx,y+.18,z),(.052,.42,.35),stage,powder,.012)
    for i in range(3):
        tx=side*(9.4+i*1.12)
        box('Sub enclosure steel grille',(tx,23.59,.37),(.912,.063,.59),stage,grille,.025)
        for dx in (-.38,.38):
            box('Sub cabinet corner guard',(tx+dx,23.551,.36),(.047,.028,.63),stage,powder,.009)
    for i in range(4):
        px=side*(2.8+i*2.45)
        box('Moving head yoke side',(px-.29,31.06,10.38),(.083,.42,.65),stage,powder,.028)
        box('Moving head yoke side',(px+.29,31.06,10.38),(.083,.42,.65),stage,powder,.028)
        rod('Moving head barrel',(px,30.94,10.31),(px,30.74,10.23),.284,stage,powder,18)
        rod('Moving head optical face',(px,30.746,10.23),(px,30.71,10.22),.20,stage,lens,16)
    box('Backstage dock casing',(side*16.2,35.31,1.16),(2.8,3.9,2.30),stage,cladding,.058)
    for j in range(3):
        z=.38+j*.57
        box('Stacked flight case',(side*17.9,32.82,z),(1.23,.8,.49),stage,powder,.027)
        box('Flight case grip',(side*17.9,32.405,z),(.27,.025,.09),stage,rail,.013)
for x in (-6.6,-3.7,3.7,6.6):
    o=box('Stage wedge monitor',(x,25.24,1.72),(.74,.47,.25),stage,powder,.048)
    o.rotation_euler.x=.22
    o=box('Wedge grille',(x,25.20,1.846),(.64,.37,.036),stage,grille,.011)
    o.rotation_euler.x=.22
for x in (-1.3,1.3):
    rod('Mic stand shaft',(x,28.4,1.57),(x,28.4,2.79),.032,stage,steel)
    for angle in (0,math.tau/3,2*math.tau/3):
        rod('Mic tripod',(x,28.4,1.64),(x+.23*math.cos(angle),28.4+.23*math.sin(angle),1.575),.025,stage,steel)
    rod('Mic boom',(x,28.4,2.79),(x,28.23,2.94),.027,stage,steel)
    rod('Mic capsule',(x,28.25,2.94),(x,28.18,2.97),.047,stage,grille,14)
for side in (-1,1):
    for x in (4.9,7.0,9.1,11.2):
        x*=side
        box('Crowd barrier perforated infill',(x,23.22,.52),(1.98,.05,.73),stage,grille,.018)
        for z in (.14,.93):
            rod('Barrier cross rail',(x-.99,23.22,z),(x+.99,23.22,z),.072,stage,rail)
        rod('Barrier floor brace',(x,23.65,.06),(x,23.22,.55),.040,stage,steel)

# Interior-only wall, ceiling panels and equipment form a continuous enclosure.
for side in (-1,1):
    box('Long wall backing',(side*29.66,0,8.65),(.45,76.5,17.30),interior_shell,cladding,.04)
    box('End wall backing',(0,side*39.22,8.65),(59.6,.42,17.30),interior_shell,cladding,.04)
    for y in range(-36,38,4):
        for z in (7.4,12.3):
            box('Perforated wall liner',(side*29.39,y,z),(.17,3.88,4.74),interior_shell,paper,.042)
        for z in (5.0,10.0,15.1):
            box('Wall base channel',(side*29.19,y,z),(.14,3.98,.13),interior_shell,steel,.012)
    for x in range(-27,28,6):
        box('End wall sound absorption',(x,side*38.94,10.05),(5.87,.17,8.8),interior_shell,paper,.04)
for y in range(-36,38,6):
    for x in range(-27,28,6):
        box('Suspended acoustic cassette',(x,y,17.53),(5.87,5.86,.24),roof,paper,.036)
        box('Cassette seam T-channel',(x+2.96,y,17.39),(.067,5.95,.087),roof,steel,.010)
for x in (-14,0,14):
    for y in range(-33,38,3):
        box('Catwalk galvanized grating',(x,y,16.75),(1.09,2.89,.092),roof,grille,.012)
        for side in (-1,1):
            rod('Catwalk guard stanchion',(x+side*.47,y,16.75),(x+side*.47,y,17.29),.043,roof,rail)
            rod('Catwalk suspension hanger',(x+side*.44,y,16.74),(x+side*.44,y,17.61),.037,roof,steel)
for side in (-1,1):
    x=side*20.5
    for y in (-22,-4,14,28):
        rod('Suspended service cable',(x,y,14.7),(x,y,16.65),.033,roof,steel)
        box('Suspended technical light',(x,y,14.73),(.46,.73,.22),roof,frame,.035)
        box('Suspended technical diffuser',(x,y,14.601),(.34,.57,.026),roof,lens,.012)
box('Closed ceiling weather deck',(0,0,17.98),(60.4,79.3,.37),roof,cladding,.054)

def light(name, group, kind, location, target, power, tint, radius, angle=0):
    data=bpy.data.lights.new(name,kind)
    data.energy, data.color = power,tint
    if kind=='AREA':
        data.shape='DISK'
        data.size=radius
    else:
        data.shadow_soft_size=radius
        data.spot_size=math.radians(angle)
        data.spot_blend=.56
    obj=bpy.data.objects.new(name,data)
    group.objects.link(obj)
    obj.location=location
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()

for loc,tgt,power,tint,radius in [
    ((-15,-13,21),(0,1,1),24300,(.85,.91,1),26),
    ((19,-16,18),(0,-2,0),16400,(1,.89,.72),22),
    ((3,26,17),(0,28,2),13600,(.95,.92,.84),16),
    ((0,-31,13),(0,-22,2),9200,(.81,.90,1),16)]:
    light('Booking softbox',overview_lighting,'AREA',loc,tgt,power,tint,radius)
for loc,tgt,power,tint,radius in [
    ((-10,-8,14),(0,-1,0),6500,(.68,.78,1),14),
    ((14,-22,14),(0,-15,1),3600,(.83,.87,1),11),
    ((0,25,12),(0,30,2),9300,(.91,.84,.72),11),
    ((0,34,10.8),(0,27,1),4250,(.57,.72,1),9)]:
    light('Concert house and stage fill',concert_lighting,'AREA',loc,tgt,power,tint,radius)
for x in (-10,-6,-2,2,6,10):
    color=(.80,.90,1) if abs(x)>5 else (1,.74,.45)
    light('Rig spot',concert_lighting,'SPOT',(x,30.66,10.16),(x*.64,23+(3 if abs(x)>5 else 0),1.58),
          6800,color,.16,35)
for x in (-22,22):
    light('Ceiling and service bounce',concert_lighting,'AREA',(x,-14,9),(x,0,17),
          1950,(.76,.84,1),8)

overview = bpy.data.objects['01 · Overview']
top = bpy.data.objects['02 · Top view']
overview.data.ortho_scale = 120
top.data.ortho_scale = 103
overview['profile']=top['profile']='booking'
def new_camera(name, location, target, lens_length):
    data = bpy.data.cameras.new(name)
    data.clip_start, data.clip_end, data.lens = .045, 420, lens_length
    obj = bpy.data.objects.new(name,data)
    cameras.objects.link(obj)
    obj.location=location
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj

def pov(name, sid, target):
    camera = new_camera(name,seats[sid].location+Vector((0,0,EYE)),target,28)
    camera['seat_id']=sid
    camera['profile']='concert'
    camera.data.sensor_fit='VERTICAL'
    camera.data.lens=camera.data.sensor_height/(2*math.tan(math.radians(65)/2))
    return camera

center=(0,27.5,2.95)
review_cameras = [
    ('01-overview',overview,cutaway),
    ('02-top',top,cutaway),
    ('03-chair-detail',new_camera('07 · Chair close-up',(-12.88,2.54,1.415),(-12.9,1.52,.51),35),cutaway),
    ('04-stage-detail',new_camera('08 · Stage close-up',(15.95,12.3,7.5),(0,29.15,5.7),29),interior),
    ('05-vip',pov('09 · VIP','vip-floor-A-2-10',center),interior),
    ('06-premium',pov('10 · Premium','premium-floor-B-6-5',center),interior),
    ('07-left',pov('11 · Left grandstand','left-grandstand-C-3-6',center),interior),
    ('08-rear',pov('12 · Rear grandstand','rear-grandstand-B-5-8',center),interior),
    ('09-roof',pov('13 · Look up','rear-grandstand-C-3-3',(0,1,16)),interior),
    ('10-rear-edge-a',pov('14 · Rear edge A','rear-grandstand-A-1-1',center),interior),
    ('11-rear-edge-d',pov('15 · Rear edge D','rear-grandstand-D-1-10',center),interior),
]
cutaway.camera=overview
interior.camera=review_cameras[4][1]
for scene, exposure in ((cutaway,.06),(interior,.06)):
    scene['source']='StageView 3D.01 · same immutable venue seat positions'
    scene['purpose']='Fictional architectural and geometric visibility review'
    scene.world=cutaway.world
    scene.render.engine='CYCLES'
    scene.cycles.samples=32
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=5
    scene.cycles.diffuse_bounces=3
    scene.render.resolution_x=1140
    scene.render.resolution_y=790
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.filepath='//renders/'
    scene.render.threads_mode='FIXED'
    scene.render.threads=8
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=exposure
bpy.context.window.scene=cutaway
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
manifest={'source':source_path.name,'layout':layout_reference,'blender_version':bpy.app.version_string,
          'views':[{'render':n,'camera':c.name,'scene':s.name} for n,c,s in review_cameras]}
(OUT/'scene-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
(OUT/'sightlines-baseline.json').write_text(json.dumps(baseline,ensure_ascii=False,indent=2),encoding='utf-8')
bpy.context.view_layer.update()
layout_audit(cutaway,args.csv,args.layout)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(destination),compress=True)

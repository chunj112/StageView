"""Generate reusable, packed PBR tiles and meter-scaled UVs for the arena."""
import math

import bpy
import numpy as np

# sRGB base color, roughness, metallic, repeat width in meters, surface family
SURFACES = {
    'Precast concrete · ash': ('Concrete · ash precast',(.52,.53,.54),.80,0,1.25,'concrete'),
    'Anti-slip stair strip': ('Concrete · abrasive stair nosing',(.50,.47,.41),.84,0,.30,'rubber'),
    'Gunmetal powder-coated steel': ('Painted steel · satin graphite',(.27,.30,.33),.54,.34,.32,'coated'),
    'Satin aluminum railing': ('Brushed metal · satin aluminum',(.54,.57,.60),.40,.78,.45,'brushed'),
    'Seat · anodized hinge': ('Brushed metal · anodized hinge',(.42,.45,.49),.44,.70,.22,'brushed'),
    'Injection-molded deep navy': ('Seat plastic · muted navy',(.18,.26,.34),.48,0,.23,'plastic'),
    'Floor · carbon shell': ('Seat plastic · charcoal',(.17,.20,.23),.49,0,.23,'plastic'),
    'Woven seat upholstery': ('Seat upholstery · slate navy',(.24,.31,.37),.83,0,.11,'woven'),
    'Floor · recessed charcoal welt': ('Seat upholstery · charcoal welt',(.19,.23,.27),.82,0,.10,'woven'),
    'Stand · textured back insert': ('Seat upholstery · stand insert',(.20,.26,.32),.79,0,.15,'woven'),
    'Floor · rubber glides': ('Rubber · chair glides',(.14,.15,.16),.89,0,.15,'rubber'),
    'Sealed graphite event floor': ('Rubber flooring · graphite arena',(.29,.32,.34),.72,0,1.15,'rubber'),
    'Black phenolic stage decking': ('Stage floor · dark phenolic sheets',(.26,.24,.22),.65,0,1.22,'deck'),
    'Deck seams and safety rubber': ('Rubber · safety and deck seams',(.14,.15,.15),.88,0,.25,'rubber'),
    'Charcoal acoustic panels': ('Acoustic panels · absorptive charcoal',(.25,.27,.29),.92,0,.48,'acoustic'),
    'Graphite loudspeaker enclosure': ('Speaker casing · textured graphite',(.22,.24,.25),.67,0,.45,'coated'),
    'Perforated loudspeaker steel': ('Speaker grille · microperforated steel',(.27,.29,.30),.66,.48,.24,'grille'),
    'Powder-coated LED surround': ('LED casing · dark powder coat',(.23,.25,.26),.56,.34,.38,'coated'),
}
ADDITIONAL = {
    'Wall paint · neutral mineral gray': ((.46,.48,.50),.83,0,1.35,'concrete'),
    'Ceiling · sealed acoustic cassette': ((.40,.43,.46),.89,0,.63,'acoustic'),
    'Wall acoustic liner · graphite': ((.36,.38,.41),.93,0,.56,'acoustic'),
}

def tile(name, rgb, data=False):
    height,width,_=rgb.shape
    image=bpy.data.images.new(name,width=width,height=height,alpha=False)
    image.colorspace_settings.name='Non-Color' if data else 'sRGB'
    rgba=np.ones((height,width,4),dtype=np.float32)
    rgba[:,:,:3]=np.clip(rgb,0,1)
    image.pixels.foreach_set(rgba.ravel())
    image.update()
    image.pack()
    return image

def mono(values):
    return np.repeat(values[:,:,None],3,axis=2)

def fields(family):
    n=256 if family in ('concrete','deck','acoustic') else 128
    y,x=np.mgrid[0:n,0:n]*(2*math.pi/n)
    waves=lambda a,b,c: np.sin(a*x+b*y+c)
    seed=sum(ord(c) for c in family)*97
    rng=np.random.default_rng(seed)
    frequency=np.fft.fftfreq(n)*n
    radius_squared=frequency[:,None]**2+frequency[None,:]**2
    def detail(cutoff):
        spectrum=np.fft.fft2(rng.normal(size=(n,n)))
        field=np.fft.ifft2(spectrum*np.exp(-radius_squared/(2*cutoff**2))).real
        field-=field.mean()
        return np.tanh(field/(1.45*field.std()))
    broad,middle,fine=(detail(scale) for scale in (3.3,17,45))
    if family=='concrete':
        return .51*broad+.32*middle+.17*fine,.17
    if family=='brushed':
        return .18*broad+.62*waves(57,1,.3)+.20*fine,.12
    if family=='woven':
        return .62*waves(30,0,0)*waves(0,29,.45)+.24*middle+.14*broad,.17
    if family=='deck':
        return .16*waves(2,34,1.5)+.58*broad+.26*fine,.14
    if family=='acoustic':
        return .27*broad+.30*middle+.43*fine,.18
    if family=='grille':
        holes=(np.cos(28*x)*np.cos(28*y))**6
        return .26*broad-.64*holes+.10*fine,.13
    return .24*broad+.35*middle+.41*fine,.12

def make_image(node_tree,image,label):
    node=node_tree.nodes.new('ShaderNodeTexImage')
    node.label=label
    node.image=image
    node.extension='REPEAT'
    return node

def apply_surface(mat, color, rough, metal, repeat, family, library):
    mat.use_nodes=True
    tree=mat.node_tree
    tree.nodes.clear()
    out=tree.nodes.new('ShaderNodeOutputMaterial')
    out.location=(490,0)
    shader=tree.nodes.new('ShaderNodeBsdfPrincipled')
    shader.location=(190,0)
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Specular IOR Level'].default_value=.39
    mat.diffuse_color=(*(v**2.2 for v in color),1)
    shader.inputs['Base Color'].default_value=mat.diffuse_color
    tree.links.new(shader.outputs['BSDF'],out.inputs['Surface'])
    height,strength=fields(family)
    key=(family,rough)
    if key not in library['roughness']:
        library['roughness'][key]=tile('SV04 roughness | '+family+' '+str(rough),mono(rough+height*.08),True)
    if family not in library['normal']:
        dx=(np.roll(height,-1,axis=1)-np.roll(height,1,axis=1))*strength
        dy=(np.roll(height,-1,axis=0)-np.roll(height,1,axis=0))*strength
        normals=np.stack((-dx,-dy,np.ones_like(dx)),axis=2)
        normals/=np.linalg.norm(normals,axis=2)[:,:,None]
        library['normal'][family]=tile('SV04 tangent normal | '+family,normals*.5+.5,True)
    base=tile('SV04 base color | '+mat.name,np.array(color)[None,None,:]*(1+height[:,:,None]*.145))
    base_node=make_image(tree,base,'Packed sRGB albedo')
    base_node.location=(-460,280)
    rough_node=make_image(tree,library['roughness'][key],'Packed roughness · Non-Color')
    rough_node.location=(-460,10)
    norm_node=make_image(tree,library['normal'][family],'Packed tangent normal · Non-Color')
    norm_node.location=(-460,-260)
    normal=tree.nodes.new('ShaderNodeNormalMap')
    normal.location=(-85,-230)
    normal.inputs['Strength'].default_value=.65
    tree.links.new(base_node.outputs['Color'],shader.inputs['Base Color'])
    tree.links.new(rough_node.outputs['Color'],shader.inputs['Roughness'])
    tree.links.new(norm_node.outputs['Color'],normal.inputs['Color'])
    tree.links.new(normal.outputs['Normal'],shader.inputs['Normal'])
    mat['sv04_repeat_m']=repeat
    mat['sv04_family']=family
    mat['sv04_provenance']='Procedural periodic tile authored in 3D.04; no external image'
    return mat

def prepare_surfaces():
    library={'roughness':{},'normal':{}}
    for old,(name,*settings) in SURFACES.items():
        mat=bpy.data.materials[old]
        mat.name=name
        apply_surface(mat,*settings,library)
    for name,settings in ADDITIONAL.items():
        apply_surface(bpy.data.materials.new(name),*settings,library)
    glass=bpy.data.materials['Fixture · cool optical glass']
    shader=glass.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(.22,.34,.49,1)
    shader.inputs['Metallic'].default_value=0
    shader.inputs['Roughness'].default_value=.26
    shader.inputs['IOR'].default_value=1.46
    shader.inputs['Coat Weight'].default_value=.24
    shader.inputs['Transmission Weight'].default_value=.12
    shader.inputs['Emission Strength'].default_value=.32
    glass.name='Glass · optical lens'
    led=bpy.data.materials['Concert LED · original 512×256 artwork']
    shader=led.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Emission Strength'].default_value=1.65
    shader.inputs['Roughness'].default_value=.62
    shader.inputs['Metallic'].default_value=.045
    led.name='LED panels · original concert artwork'
    led['sv04_provenance']='Original 512 × 256 StageView artwork inherited from 3D.02'
    for name in ('Neutral fixture diffuser','Fixture · warm footlight glass'):
        m=bpy.data.materials[name]
        m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=.85

def meter_uvs(mesh):
    tiling={i:mat['sv04_repeat_m'] for i,mat in enumerate(mesh.materials)
            if mat and 'sv04_repeat_m' in mat}
    if not tiling:
        return False
    uvs=mesh.uv_layers.new(name='SV04 meter tiles',do_init=True)
    for face in mesh.polygons:
        scale=tiling.get(face.material_index)
        if scale is None:
            continue
        axis=max(range(3),key=lambda i:abs(face.normal[i]))
        u,v=((1,2),(0,2),(0,1))[axis]
        flip=-1 if face.normal[axis]<0 else 1
        for loop in face.loop_indices:
            p=mesh.vertices[mesh.loops[loop].vertex_index].co
            uvs.uv[loop].vector=(p[u]*flip/scale,p[v]/scale)
    mesh.uv_layers.active=uvs
    uvs.active_render=True
    return True

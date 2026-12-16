import math

import bmesh
import bpy
from mathutils import Vector


def material(name, rgb, roughness=.55, metal=0, emission=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1)
    if not mat.use_nodes:
        mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Emission Color'].default_value = (*rgb, 1)
    shader.inputs['Emission Strength'].default_value = emission
    return mat


def mesh(name, vertices, faces, group, mat, bevel=0, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    edit = bmesh.new()
    edit.from_mesh(data)
    bmesh.ops.recalc_face_normals(edit, faces=edit.faces)
    assert all(edge.is_manifold for edge in edit.edges), name
    edit.to_mesh(data)
    edit.free()
    for face in data.polygons:
        face.use_smooth = smooth
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    data.materials.append(mat)
    if bevel:
        modifier = obj.modifiers.new('Rolled edges', 'BEVEL')
        modifier.width, modifier.segments = bevel, 3
        modifier.harden_normals = True
    if bevel or smooth:
        obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def box(name, point, size, group, mat, bevel=0):
    x,y,z = (value/2 for value in size)
    obj = mesh(name,[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),
                     (-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],
               [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],group,mat,bevel)
    obj.location = point
    return obj


def tube(name, a, b, diameter, group, mat, sides=12):
    a,b = Vector(a),Vector(b)
    half = (b-a).length/2
    points = [(diameter/2*math.cos(math.tau*i/sides),diameter/2*math.sin(math.tau*i/sides),z)
              for z in (-half,half) for i in range(sides)]
    faces = [tuple(range(sides-1,-1,-1)),tuple(range(sides,sides*2))]
    faces += [(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)]
    obj = mesh(name,points,faces,group,mat,smooth=True)
    obj.location = (a+b)/2
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = (b-a).to_track_quat('Z','Y')
    return obj


def profiles(name, levels, group, mat, thickness, horizontal=False):
    # Round the outer corners without changing the mounting envelope.
    samples = (-1,-.94,-.83,-.65,-.38,0,.38,.65,.83,.94,1)
    refined = []
    for index, line in enumerate(levels[:-1]):
        next_line=levels[index+1]
        if index == 0:
            refined.append(line)
        before=levels[max(0,index-1)]
        after=levels[min(len(levels)-1,index+2)]
        for t in (.33,.67,1):
            refined.append(tuple(
                .5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t)
                for a,b,c,d in zip(before,line,next_line,after)
            ))
    front = [(u*width, depth+sweep*u*u, z+dip*u*u)
             for z,width,depth,sweep,dip in refined for u in samples]
    back = [(x,y,z-thickness) if horizontal else (x,y-thickness,z) for x,y,z in front]
    n, stride = len(front),len(samples)
    faces=[]
    for r in range(len(refined)-1):
        for c in range(stride-1):
            i=r*stride+c
            face=(i,i+stride,i+stride+1,i+1)
            faces.extend([face,tuple(n+j for j in reversed(face))])
    rim=list(range(stride))+[r*stride+stride-1 for r in range(1,len(refined))]
    rim+=list(range(n-2,n-stride-1,-1))+[r*stride for r in range(len(refined)-2,0,-1)]
    faces.extend((a,b,b+n,a+n) for a,b in zip(rim,rim[1:]+rim[:1]))
    return mesh(name,front+back,faces,group,mat,.008,True)


def join_parts(parts, data_name):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:
        bpy.context.view_layer.objects.active=obj
        with bpy.context.temp_override(object=obj,active_object=obj):
            for modifier in list(obj.modifiers):
                bpy.ops.object.modifier_apply(modifier=modifier.name)
        obj.select_set(True)
    pivot=parts[0]
    bpy.context.view_layer.objects.active=pivot
    bpy.ops.object.join()
    data=pivot.data
    data.transform(pivot.matrix_world)
    data.name=data_name
    bpy.data.objects.remove(pivot,do_unlink=True)
    return data

import hashlib
import struct

from bpy_extras.object_utils import world_to_camera_view


def full_arena_bound(scene, camera):
    return [
        world_to_camera_view(scene,camera,obj.matrix_world@vertex.co)
        for name in ('Rounded concrete foundation','Concrete bowl perimeter')
        for obj in (scene.objects[name],) for vertex in obj.data.vertices
    ]


def fit_cutaway(scene, camera, margin=.055):
    distance=max(max(abs(p.x-.5),abs(p.y-.5)) for p in full_arena_bound(scene,camera))
    camera.data.ortho_scale*=distance/(.5-margin)


def mesh_signature(mesh):
    digest=hashlib.sha256()
    for vertex in mesh.vertices:
        digest.update(struct.pack('<fff', *vertex.co))
    for face in mesh.polygons:
        digest.update(struct.pack('<I',len(face.vertices)))
        for index in face.vertices:
            digest.update(struct.pack('<I',index))
    return digest.hexdigest()


def inherited(scene):
    meshes={}
    objects={}
    for obj in scene.objects:
        if obj.type=='LIGHT':
            continue
        entry={'matrix':[float(v) for row in obj.matrix_world for v in row]}
        if obj.type=='MESH':
            if obj.data.name not in meshes:
                meshes[obj.data.name]=mesh_signature(obj.data)
            entry['mesh']=obj.data.name
        if obj.type=='CAMERA':
            camera=obj.data
            entry['camera']=[camera.type,camera.lens,camera.ortho_scale,camera.sensor_fit,
                             camera.sensor_width,camera.sensor_height,camera.clip_start,camera.clip_end]
        objects[obj.name]=entry
    return {'objects':objects,'meshes':meshes}

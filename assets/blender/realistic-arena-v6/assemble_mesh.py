
"""Bake static render meshes into one spatially conservative batch per material."""
from collections import defaultdict

import bpy
from mathutils import Matrix


class Batch:
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.normals = []
        self.uv = []


def triangles(mesh, transform):
    mesh.calc_loop_triangles()
    negative = transform.to_3x3().determinant() < 0
    for face in mesh.loop_triangles:
        loops = tuple(reversed(face.loops)) if negative else face.loops
        yield face.material_index, loops


def merge_geometry(sources, destination, depsgraph, asset, local_pivot=False):
    batches = defaultdict(Batch)
    source_primitives = 0
    source_triangles = 0
    degenerate = 0
    for obj in sources:
        evaluated = obj.evaluated_get(depsgraph)
        mesh = evaluated.to_mesh(preserve_all_data_layers=True, depsgraph=depsgraph)
        assert mesh and mesh.polygons, obj.name
        transform = Matrix.Identity(4) if local_pivot else obj.matrix_world
        normal_transform = transform.to_3x3().inverted().transposed()
        positions = [transform @ v.co for v in mesh.vertices]
        normals = [(normal_transform @ p.vector).normalized() for p in mesh.corner_normals]
        uv = mesh.uv_layers.active.data if mesh.uv_layers.active else None
        slot_vertices = defaultdict(dict)
        for slot, loops in triangles(mesh, transform):
            source_triangles += 1
            material = mesh.materials[slot]
            assert material, (obj.name, slot)
            verts = [mesh.loops[i].vertex_index for i in loops]
            a, b, c = (positions[i] for i in verts)
            if (b - a).cross(c - a).length_squared <= 1e-24:
                degenerate += 1
                continue
            mapping = slot_vertices[material]
            batch = batches[material]
            for index in verts:
                if index not in mapping:
                    mapping[index] = len(batch.vertices)
                    batch.vertices.append(positions[index])
            batch.faces.append(tuple(mapping[i] for i in verts))
            batch.normals.extend(normals[i] for i in loops)
            batch.uv.extend(tuple(uv[i].uv) if uv else (0, 0) for i in loops)
        source_primitives += len(slot_vertices)
        evaluated.to_mesh_clear()

    output = []
    for material, batch in sorted(batches.items(), key=lambda item: item[0].name):
        name = f'{asset} | {material.name}'
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(batch.vertices, [], batch.faces)
        mesh.materials.append(material)
        mesh.polygons.foreach_set('use_smooth', [True] * len(batch.faces))
        mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', [v for point in batch.uv for v in point])
        mesh.normals_split_custom_set(batch.normals)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        destination.objects.link(obj)
        output.append(obj)
    return output, {
        'sourceObjects': len(sources), 'sourceDrawPrimitives': source_primitives,
        'sourceTriangles': source_triangles, 'degenerateTrianglesRemoved': degenerate,
    }

"""Frame complete chairs in the 16:9 review close-ups."""
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

DETAILS = {
    'FLOOR_SEAT_CLOSEUP': ('05-floor-seat', 'premium-floor-A-1-1'),
    'GRANDSTAND_SEAT_CLOSEUP': ('06-grandstand-seat', 'left-grandstand-B-3-10'),
}


def chair_extent(scene, camera, chair):
    corners = [world_to_camera_view(scene, camera, chair.matrix_world @ Vector(point))
               for point in chair.bound_box]
    assert all(point.z > camera.data.clip_start for point in corners)
    return max(max(abs(point.x - .5), abs(point.y - .5)) for point in corners)


def fit_detail(scene, camera, chair):
    extent = chair_extent(scene, camera, chair)
    camera.data.lens *= min(1, .445 / extent)

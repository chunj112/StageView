"""Check PBR serialization using a temporary GLB with representative assets."""
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory

import bpy

assert Path(bpy.data.filepath).name=='StageView-3D04.blend'
bpy.ops.object.select_all(action='DESELECT')
sample=('vip-floor-A-1-1','left-grandstand-B-3-10','Tier left-grandstand 1/1',
        'Stage deck','Main LED emitting face','Moving-head objective')
for name in sample:
    bpy.data.objects[name].select_set(True)
with TemporaryDirectory(prefix='stageview-3d04-probe-') as temporary:
    path=Path(temporary)/'material-sample.glb'
    assert 'FINISHED' in bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',
        use_selection=True,export_cameras=False,export_lights=False)
    raw=path.read_bytes()
    length,kind=struct.unpack_from('<I4s',raw,12)
    assert kind==b'JSON'
    document=json.loads(raw[20:20+length])
result={}
for entry in document['materials']:
    name=entry['name']
    pbr=entry.get('pbrMetallicRoughness',{})
    result[name]={
        'base_color_texture':'baseColorTexture' in pbr,
        'metallic_roughness_texture':'metallicRoughnessTexture' in pbr,
        'normal_texture':'normalTexture' in entry,
        'emissive_texture':'emissiveTexture' in entry,
        'extensions':sorted(entry.get('extensions',{})),
    }
for name in ('Concrete · ash precast','Seat plastic · charcoal','Seat plastic · muted navy',
             'Seat upholstery · slate navy','Stage floor · dark phenolic sheets'):
    assert all(result[name][key] for key in ('base_color_texture','metallic_roughness_texture','normal_texture')),name
assert result['LED panels · original concert artwork']['emissive_texture']
assert 'KHR_materials_transmission' in result['Glass · optical lens']['extensions']
summary={'mode':'temporary GLB inspection; no scene distributed','sample_objects':list(sample),
         'materials':result,'extensions':document.get('extensionsUsed',[])}
(Path(__file__).resolve().parent/'verification-gltf-materials.json').write_text(
    json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf-8')
print('PASS temporary GLB PBR maps, LED emissive and lens transmission.')

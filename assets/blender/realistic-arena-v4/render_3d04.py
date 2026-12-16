"""Render selected views from the saved master; keep complete frames on resume."""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import time

import bpy

parser=argparse.ArgumentParser()
parser.add_argument('--output',type=Path,required=True)
parser.add_argument('--samples',type=int,default=14)
parser.add_argument('--width',type=int,default=960)
parser.add_argument('--views',nargs='+')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
folder=Path(__file__).resolve().parent
manifest=json.loads((folder/'scene-manifest.json').read_text(encoding='utf-8'))
output=args.output.resolve()
output.mkdir(parents=True,exist_ok=True)
record=output/'render-timings.json'
timings=json.loads(record.read_text(encoding='utf-8')) if record.exists() else {}
master=hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()
carry_path=folder/'camera-framing-revision.json'
carry=json.loads(carry_path.read_text(encoding='utf-8')) if carry_path.exists() else {}
for view in manifest['views']:
    key=view['id']
    if args.views and key not in args.views:
        continue
    file=output/(key+'.png')
    prior=timings.get(key,{}).get('master_sha256')
    same_view=prior==master or (
        carry.get('after')==master and carry.get('before')==prior
        and key!=carry.get('view'))
    if same_view and file.exists() and file.read_bytes()[-8:-4]==b'IEND':
        continue
    scene=bpy.data.scenes[view['scene']]
    bpy.context.window.scene=scene
    scene.camera=bpy.data.objects[view['camera']]
    scene.render.engine='CYCLES'
    scene.cycles.samples=args.samples
    scene.cycles.adaptive_threshold=.08
    scene.cycles.use_denoising=True
    scene.render.threads_mode='FIXED'
    scene.render.threads=8
    scene.render.resolution_x=args.width
    scene.render.resolution_y=round(args.width*665/960)
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.filepath=str(file)
    print('RENDER',key,flush=True)
    start=time.perf_counter()
    bpy.ops.render.render(write_still=True)
    timings[key]={'seconds':round(time.perf_counter()-start,2),'samples':args.samples,
                  'width':scene.render.resolution_x,'height':scene.render.resolution_y,'master_sha256':master}
    record.write_text(json.dumps(timings,indent=2),encoding='utf-8')

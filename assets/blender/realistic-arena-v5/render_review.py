"""Render the Full HD review set and resume without repeating completed frames."""
import argparse
import hashlib
import json
from pathlib import Path
import sys
import time

import bpy

parser=argparse.ArgumentParser()
parser.add_argument('--output',type=Path,required=True)
parser.add_argument('--views',nargs='+')
parser.add_argument('--samples',type=int,default=8)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
root=Path(__file__).resolve().parent
manifest=json.loads((root/'review-manifest.json').read_text(encoding='utf-8'))
master=hashlib.sha256(Path(bpy.data.filepath).read_bytes()).hexdigest()
output=args.output.resolve()
output.mkdir(parents=True,exist_ok=True)
log=output/'render-timings.json'
timings=json.loads(log.read_text(encoding='utf-8')) if log.exists() else {}
revision_path=root/'camera-framing-revision.json'
revision=json.loads(revision_path.read_text(encoding='utf-8')) if revision_path.exists() else {}
for row in manifest['renders']:
    key=row['id']
    if args.views and key not in args.views:
        continue
    path=output/(key+'.png')
    previous=timings.get(key,{})
    prior=previous.get('master_sha256')
    same_view=prior==master or (revision.get('before')==prior and revision.get('after')==master
                              and key not in revision['rerender'])
    if same_view and previous.get('samples')==args.samples and path.exists() and path.read_bytes()[-8:-4]==b'IEND':
        continue
    scene=bpy.data.scenes[row['scene']]
    bpy.context.window.scene=scene
    scene.camera=bpy.data.objects[row['camera']]
    scene.render.engine='CYCLES'
    scene.cycles.samples=args.samples
    scene.cycles.adaptive_threshold=.12
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=4
    scene.cycles.diffuse_bounces=2
    scene.cycles.glossy_bounces=2
    scene.render.threads_mode='FIXED'
    scene.render.threads=10
    scene.render.resolution_x,scene.render.resolution_y=1920,1080
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.filepath=str(path)
    print('RENDER',key,flush=True)
    start=time.perf_counter()
    bpy.ops.render.render(write_still=True)
    timings[key]={'seconds':round(time.perf_counter()-start,2),'samples':args.samples,
                  'width':1920,'height':1080,'master_sha256':master}
    checkpoint=log.with_suffix('.tmp')
    checkpoint.write_text(json.dumps(timings,indent=2),encoding='utf-8')
    checkpoint.replace(log)

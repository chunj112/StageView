"""Render from the saved master. Existing complete frames are kept on resume."""
import argparse
import json
from pathlib import Path
import sys
import time

import bpy

parser=argparse.ArgumentParser()
parser.add_argument('--output',type=Path,required=True)
parser.add_argument('--samples',type=int,default=12)
parser.add_argument('--width',type=int,default=900)
parser.add_argument('--views',nargs='+')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
source=Path(__file__).resolve().parent
out=args.output.resolve()
out.mkdir(parents=True,exist_ok=True)
manifest=json.loads((source/'scene-manifest.json').read_text(encoding='utf-8'))
log=out/'render-timings.json'
timings=json.loads(log.read_text(encoding='utf-8')) if log.exists() else {}
for spec in manifest['views']:
    key=spec['id']
    if args.views and key not in args.views:
        continue
    target=out/(key+'.png')
    if key in timings and target.exists() and target.read_bytes()[-8:-4]==b'IEND':
        continue
    scene=bpy.data.scenes[spec['scene']]
    bpy.context.window.scene=scene
    scene.camera=bpy.data.objects[spec['camera']]
    scene.render.engine='CYCLES'
    scene.cycles.samples=args.samples
    scene.cycles.adaptive_threshold=.08
    scene.cycles.use_denoising=True
    scene.render.threads_mode='FIXED'
    scene.render.threads=8
    scene.render.resolution_x=args.width
    scene.render.resolution_y=round(args.width*790/1140)
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.filepath=str(target)
    print('RENDER',key,flush=True)
    started=time.perf_counter()
    bpy.ops.render.render(write_still=True)
    timings[key]={'seconds':round(time.perf_counter()-started,2),'samples':args.samples,
                  'width':scene.render.resolution_x,'height':scene.render.resolution_y}
    log.write_text(json.dumps(timings,indent=2),encoding='utf-8')


"""Render a selected set of review views. The original is optionally rendered read-only."""
import argparse
import json
import sys
import time
from pathlib import Path

import bpy

parser=argparse.ArgumentParser()
parser.add_argument('--output',type=Path,required=True)
parser.add_argument('--views',nargs='+')
parser.add_argument('--samples',type=int,default=24)
parser.add_argument('--before',action='store_true')
parser.add_argument('--scale',type=int,default=100)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
out=args.output.resolve()
manifest=json.loads((out/'scene-manifest.json').read_text(encoding='utf-8'))
report_name='render-timings-before.json' if args.before else 'render-timings-v2.json'
timings={}
if (out/report_name).exists():
    timings=json.loads((out/report_name).read_text(encoding='utf-8'))
if args.before:
    entries=[
        ('01-overview','01 · Overview'),
        ('02-top','02 · Top view'),
        ('05-vip','03 · VIP'),
        ('08-rear','04 · Rear grandstand'),
    ]
    scene=bpy.context.scene
    jobs=[(key,bpy.data.objects[cam],scene) for key,cam in entries]
    folder=out/'before'
else:
    jobs=[(entry['render'],bpy.data.objects[entry['camera']],bpy.data.scenes[entry['scene']])
          for entry in manifest['views']]
    folder=out/'renders'
folder.mkdir(exist_ok=True)
for key,camera,scene in jobs:
    if args.views and key not in args.views:
        continue
    bpy.context.window.scene=scene
    scene.camera=camera
    scene.render.engine='CYCLES'
    scene.cycles.samples=args.samples
    scene.cycles.use_denoising=True
    scene.render.resolution_percentage=args.scale
    scene.render.threads_mode='FIXED'
    scene.render.threads=8
    scene.render.image_settings.file_format='PNG'
    scene.render.filepath=str(folder/f'{key}.png')
    print('RENDER', key, scene.name, flush=True)
    started=time.perf_counter()
    bpy.ops.render.render(write_still=True)
    timings[key]={'seconds':round(time.perf_counter()-started,2),'samples':args.samples,'scale':args.scale,
                  'width':scene.render.resolution_x,'height':scene.render.resolution_y}
    (out/report_name).write_text(json.dumps(timings,indent=2),encoding='utf-8')

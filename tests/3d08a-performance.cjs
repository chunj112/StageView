
const assert = require('node:assert/strict');
const { mkdir, writeFile } = require('node:fs/promises');
const { dirname } = require('node:path');
const { withChrome, until } = require('./phase03-browser.cjs');
const url = (process.env.STAGEVIEW_SITE_URL || 'http://127.0.0.1:5194') + '/events/midnight-frequencies/booking';
const output = process.argv[2];
const ready = 'document.querySelector(".sv-canvas")?.dataset.arenaAsset === "ready" && document.querySelector(".sv-canvas")?.dataset.arenaPending === "false"';
const mode = m => 'document.querySelector(".sv-canvas")?.dataset.venueMode === ' + JSON.stringify(m);
const vip = require('../assets/export/stageview-3d06/layout.stageview-arena-v1.json').seats[0];

async function scenario({ ev, send, setMetrics, errors }) {
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `
    let renderer = 0;
    const renderers = new Map();
    window.perfCommits = {};
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
      supportsFiber: true, renderers,
      inject(api) { renderers.set(++renderer, api); return renderer; },
      onCommitFiberUnmount() {},
      onCommitFiberRoot(_, root) {
        function count(fiber) {
          if ((fiber.flags & 1) && typeof fiber.type === 'function' && fiber.type.name) {
            const n = fiber.type.name;
            window.perfCommits[n] = (window.perfCommits[n] || 0) + 1;
          }
          if (fiber.child) count(fiber.child);
          if (fiber.sibling) count(fiber.sibling);
        }
        count(root.current);
      }
    };` });
  async function run(width,height,mobile) {
    await setMetrics(width,height,mobile);
    await send('Page.navigate',{url});
    for (let attempt = 0; !(await ev(ready)); attempt++) {
      if (attempt >= 300) throw new Error('Venue did not load: ' + await ev('document.body.innerText.slice(0,600)') + JSON.stringify(errors));
      await new Promise(resolve => setTimeout(resolve,100));
    }
    const readyAt = await ev('performance.now()');
    await ev(`(async () => {
      const dep = p => performance.getEntriesByType('resource').find(e=>e.name.includes(p)).name;
      const {_roots} = await import(dep('/@react-three_fiber.js?'));
      const {Vector3} = await import(dep('/three.js?'));
      const {useCameraState} = await import('/src/features/venue3d/camera/cameraStateMachine.ts');
      const {useGraphics} = await import('/src/features/venue3d/graphics/graphicsQuality.ts');
      const canvas = document.querySelector('.sv-canvas canvas');
      const s = _roots.get(canvas).store.getState();
      const gl = s.gl.getContext();
      const gpu = gl.getExtension('WEBGL_debug_renderer_info');
      const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      const original = s.gl.render.bind(s.gl);
      let data;
      const queries = [];
      s.gl.render = (scene,camera) => {
        if (!data) return original(scene,camera);
        const begin = performance.now();
        const q = timer && data.cpu.length%8===0 ? gl.createQuery() : null;
        if(q) gl.beginQuery(timer.TIME_ELAPSED_EXT,q);
        try { return original(scene,camera); }
        finally {
          if(q){gl.endQuery(timer.TIME_ELAPSED_EXT);queries.push(q);}
          data.cpu.push(performance.now()-begin); data.frames.push(begin);
          data.calls=s.gl.info.render.calls; data.triangles=s.gl.info.render.triangles;
        }
      };
      for (const method of ['setPointerCapture','releasePointerCapture']) {
        const capture = Element.prototype[method];
        Element.prototype[method] = function(id) { if (id !== 981) return capture.call(this,id); };
      }
      function stats(a) {
        if(!a.length)return null;
        const sorted=a.slice().sort((a,b)=>a-b);
        return {mean:a.reduce((x,y)=>x+y,0)/a.length,p95:sorted[Math.ceil(.95*a.length)-1]};
      }
      async function measure(kind) {
        const counts={...window.perfCommits};
        const f=data={cpu:[],frames:[]};
        const begin=performance.now();
        const b=canvas.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
        const rotate=kind==='orbit'||kind==='look';
        const pointer=(type,dx,buttons)=>canvas.dispatchEvent(new PointerEvent(type,{pointerId:981,pointerType:'mouse',clientX:x+dx,clientY:y,button:0,buttons,bubbles:true}));
        if(rotate)pointer('pointerdown',0,1);
        if(kind==='section')useCameraState.getState().section('vip-floor','vip-floor-A');
        if(kind==='select')useCameraState.getState().preview('vip-floor-A-1-1');
        let previous=-1;
        await new Promise(done=>{
          function step(now) {
            const elapsed=now-begin;
            if(rotate)pointer('pointermove',Math.min(1396,elapsed/2100*1396),1);
            if(kind==='switch'){
              const i=Math.min(5,Math.floor(elapsed/330));
              if(i!==previous){useCameraState.getState().preview(i%2?'vip-floor-A-1-1':'rear-grandstand-D-1-10');previous=i;}
            }
            if(['select','section'].includes(kind)&&!useCameraState.getState().moving){f.transitionMs=Math.round(elapsed);return done();}
            if(['overview','seated'].includes(kind))s.invalidate();
            if(elapsed<(kind==='switch'?2700:2100))requestAnimationFrame(step);else done();
          }
          requestAnimationFrame(step);
        });
        if(rotate)pointer('pointerup',1396,0);
        data=undefined;
        const gpuTimes=[];
        for(const q of queries.splice(0)){
          if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(timer.GPU_DISJOINT_EXT))
            gpuTimes.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);
          gl.deleteQuery(q);
        }
        const gaps=stats(f.frames.slice(1).map((n,i)=>n-f.frames[i]));
        const materials=new Set();
        s.scene.traverse(o=>{if(o.isMesh)for(const m of [o.material].flat())materials.add(m);});
        return {
          renders:f.frames.length, fps:gaps?1000/gaps.mean:null, frameMs:gaps, cpuSubmitMs:stats(f.cpu), gpuMs:stats(gpuTimes),
          calls:f.calls,triangles:f.triangles,transitionMs:f.transitionMs,
          resources:{...s.gl.info.memory,materials:materials.size,programs:s.gl.info.programs.length,jsHeap:performance.memory?.usedJSHeapSize},
          pose:s.camera.position.toArray(),direction:s.camera.getWorldDirection(new Vector3()).toArray(),
          react:Object.fromEntries(Object.entries(window.perfCommits).filter(([n,v])=>v>(counts[n]||0)).map(([n,v])=>[n,v-(counts[n]||0)]))
        };
      }
      window.perfStage={measure,quality:q=>useGraphics.getState().setPreference(q),renderer:gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL),gpuTimer:!!timer,
        assets:()=>{const a=performance.getEntriesByType('resource').filter(r=>r.name.includes('/stageview-3d06/')&&r.name.endsWith('.glb'));return {requests:a.length,distinct:new Set(a.map(r=>r.name)).size,lastResponseMs:Math.max(0,...a.map(r=>r.responseEnd)),bytes:a.reduce((s,r)=>s+r.encodedBodySize,0)};}
      };
    })()`);
    await ev('window.perfStage.quality(' + JSON.stringify(mobile?'LOW':'HIGH') + ')');
    const results = {};
    for(const kind of ['overview','orbit','section','select','idle','seated','look','revisit','switch','repeat']) {
      if(kind==='revisit') {
        await ev("import('/src/features/venue3d/camera/cameraStateMachine.ts').then(m=>{m.useCameraState.getState().back()})");
        await until(()=>ev(mode('SECTION_FOCUS')+' && '+ready),'return to section');
      }
      const began = await ev('performance.now()');
      results[kind] = await ev('window.perfStage.measure(' + JSON.stringify(kind==='repeat'?'switch':kind==='revisit'?'select':kind) + ')');
      if(kind==='section') {
        await until(()=>ev(mode('SECTION_FOCUS')+' && '+ready),'section assets');
        if (process.env.STAGEVIEW_SECTION_DWELL_MS)
          await new Promise(resolve=>setTimeout(resolve,Number(process.env.STAGEVIEW_SECTION_DWELL_MS)));
      }
      if(kind==='revisit'||kind==='select') {
        await until(()=>ev(mode('FIRST_PERSON')+' && '+ready),'ready POV');
        results[kind].readyMs = (await ev('performance.now()')) - began;
      }
      if(['select','switch','repeat'].includes(kind)) await until(()=>ev(mode('FIRST_PERSON')+' && '+ready),'seat assets');
    }
    assert(results.look.pose.every((v,i)=>Math.abs(v-vip.eyePosition[i])<1e-5));
    assert.equal(await ev('document.querySelectorAll(".sv-cart-seats li").length'),0);
    const assets = await ev('window.perfStage.assets()');
    assert.equal(assets.requests,assets.distinct);
    return {width,height,mobile,readyAt,assets,renderer:await ev('window.perfStage.renderer'),gpuTimer:await ev('window.perfStage.gpuTimer'),results};
  }
  const desktop=await run(1440,920,false);
  const mobile=await run(390,844,true);
  assert.deepEqual(errors,[]);
  await mkdir(dirname(output),{recursive:true});
  await writeFile(output,JSON.stringify({desktop,mobile},null,2)+'\n',{flag:'wx'});
  console.log('PASS',output);
}
scenario.startUrl=url;
assert(output,'Supply an unused result path');
withChrome(scenario).catch(error=>{console.error(error);process.exitCode=1;});

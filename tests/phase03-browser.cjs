const { spawn } = require('node:child_process');
const {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { once } = require('node:events');
const { basename, dirname, join } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const assert = require('node:assert/strict');

async function until(check, desc) {
  for (let i = 0; i < 100; i++) {
    const result = await check();
    if (result) return result;
    await delay(95);
  }
  throw new Error('Timed out: ' + desc);
}

async function verify(profile, scenario) {
  const port = (
    await until(
      () =>
        readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null),
      'DevTools',
    )
  ).split(/\r?\n/)[0];
  const [tab] = await fetch('http://127.0.0.1:' + port + '/json/list').then(
    (r) => r.json(),
  );
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  const pending = new Map();
  const errors = [];
  const hooks = new Map();
  let sequence = 0;
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data);
    hooks.get(msg.method)?.(msg.params);
    if (msg.id) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    }
    if (msg.method === 'Runtime.exceptionThrown')
      errors.push(msg.params.exceptionDetails);
    if (
      msg.method === 'Runtime.consoleAPICalled' &&
      msg.params.type === 'error'
    )
      errors.push(msg.params.args);
    if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error')
      errors.push(msg.params.entry.text);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const ev = async (expression) => {
    const result = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails)
      throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const mouse = (type, x, y, opts = {}) =>
    send('Input.dispatchMouseEvent', { type, x, y, ...opts });
  const touch = (type, touchPoints) =>
    send('Input.dispatchTouchEvent', { type, touchPoints });
  async function clickPoint(x, y) {
    await mouse('mouseMoved', x, y);
    await mouse('mousePressed', x, y, {
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 });
  }
  async function drag(x, y, dx, dy) {
    await mouse('mouseMoved', x, y);
    await mouse('mousePressed', x, y, {
      button: 'left',
      buttons: 1,
      clickCount: 1,
    });
    for (let n = 1; n <= 5; n++)
      await mouse('mouseMoved', x + (dx * n) / 5, y + (dy * n) / 5, {
        button: 'left',
        buttons: 1,
      });
    await mouse('mouseReleased', x + dx, y + dy, {
      button: 'left',
      clickCount: 1,
    });
  }
  async function clickButton(label) {
    const p = await ev(`(() => { const label = ${JSON.stringify(label)};
      const button = [...document.querySelectorAll('button')].find(element => element.getAttribute('aria-label') === label || element.textContent.trim() === label);
      if (!button) throw Error('Button missing: ' + label);
      if (button.disabled) throw Error('Button is disabled: ' + label);
      button.scrollIntoView({block:'nearest'});
      const rect = button.getBoundingClientRect();
      return [rect.x + rect.width / 2, rect.y + rect.height / 2];
    })()`);
    await clickPoint(...p);
  }
  const mode = () =>
    ev('document.querySelector(".viewport-tag")?.innerText.trim()');
  const waitMode = (text) =>
    until(async () => (await mode()) === text, 'mode ' + text);
  const seatId = () =>
    ev('document.querySelector("[data-seat-id]")?.dataset.seatId');
  const pose = () => ev('stageviewCheck.pose()');
  const rect = () =>
    ev('document.querySelector("canvas").getBoundingClientRect().toJSON()');
  const target = (filters) =>
    ev('stageviewCheck.target(' + JSON.stringify(filters) + ')');
  const order = () =>
    ev(
      '[...document.querySelectorAll(".order-preview")].map(element => element.getAttribute("aria-label").slice(8))',
    );
  async function setMetrics(width, height, mobile = false) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile,
    });
  }
  const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
  async function eventListeners() {
    const counts = [];
    for (const expression of ['window', 'document.querySelector("canvas")']) {
      const { result } = await send('Runtime.evaluate', {
        expression,
        objectGroup: 'phase03-listeners',
      });
      const { listeners } = await send('DOMDebugger.getEventListeners', {
        objectId: result.objectId,
      });
      counts.push(listeners.map(({ type }) => type).sort());
    }
    await send('Runtime.releaseObjectGroup', {
      objectGroup: 'phase03-listeners',
    });
    return counts;
  }
  const size = 960;
  const capture = async (name) => {
    await ev('window.scrollTo(0, 0)');
    await mouse('mouseMoved', 5, 5);
    await delay(250);
    if (process.env.STAGEVIEW_NO_SCREENSHOTS === '1') return;
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(
      join('docs/references/phase-03', name + '.png'),
      data,
      'base64',
    );
  };
  async function selectSeat(filters, hover = false) {
    await ev('window.scrollTo(0,0)');
    const hit = await target(filters);
    assert(hit, 'visible pixel for ' + JSON.stringify(filters));
    if (hover) {
      await mouse('mouseMoved', ...hit.point);
      await until(
        () =>
          ev(
            `document.querySelector('[role="tooltip"]')?.textContent.includes(${JSON.stringify(hit.id)})`,
          ),
        'tooltip ID',
      );
    }
    await clickPoint(...hit.point);
    await until(
      async () => (await seatId()) === hit.id,
      'selected exact ID ' + hit.id,
    );
    return hit;
  }

  try {
    for (const domain of ['Page', 'Runtime', 'Log'])
      await send(domain + '.enable');
    await setMetrics(1440, size);
    await send('Page.navigate', {
      url: scenario?.startUrl ?? (process.env.STAGEVIEW_SITE_URL ?? 'http://127.0.0.1:5173') + '/preview',
    });
    if (scenario?.startUrl)
      return await scenario({
        ev,
        send,
        errors,
        mouse,
        clickPoint,
        clickButton,
        setMetrics,
      });
    await until(
      () => ev('document.querySelector("canvas[data-engine]")?.width > 500'),
      'arena canvas',
    );
    await ev(`(async () => {
      const resource = (part) => performance.getEntriesByType('resource').find(entry => entry.name.includes(part)).name;
      const fiber = await import(resource('/@react-three_fiber.js?'));
      const three = await import(resource('/three.js?'));
      const { demoInventory } = await import('/src/features/venue3d/seating/demoInventory.ts');
      const { seatsByInstance } = await import('/src/features/venue3d/seating/venueLayout.ts');
      const { stageTarget } = await import('/src/features/venue3d/camera/seatedPose.ts');
      const canvas = document.querySelector('canvas');
      const state = () => fiber._roots.get(canvas).store.getState();
      window.stageviewCheck = {
        pose() {
          const {camera,scene,gl} = state();
          return { position: camera.position.toArray(), quaternion: camera.quaternion.toArray(), fov: camera.fov,
            stageAlignment: camera.getWorldDirection(new three.Vector3()).dot(stageTarget.clone().sub(camera.position).normalize()),
            arena: scene.getObjectByName('StageView indoor arena').uuid,
            seatMesh: scene.getObjectByName('Seat upholstery').uuid, seats: scene.getObjectByName('Seat upholstery').count, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures,
            interior: scene.getObjectByName('Arena interior canopy')?.visible, speakerAsset: Boolean(scene.getObjectByName('Asset Cabinet')), dpr: gl.getPixelRatio(),
            width: state().size.width };
        },
        target({ section, status, first = false, high = false, middle, center, runway, except = [] }) {
          const {scene,camera} = state();
          camera.updateMatrixWorld();
          const root = scene.getObjectByName('StageView indoor arena');
          const ray = new three.Raycaster();
          const candidates = seatsByInstance.map((seat, index) => ({ seat, index })).filter(({seat}) =>
            (!section || seat.sectionId === section) && (!status || demoInventory.get(seat.id).status === status) &&
            !except.includes(seat.id) && (!first || seat.row === 1) && (!high || seat.row === 5) && (!middle || seat.row === middle) && (!center || seat.blockId.endsWith("-B")) && (!runway || Math.abs(seat.position[0]) < 5));
          const rect = canvas.getBoundingClientRect();
          for (const {seat,index} of candidates) {
            for (const [y,z] of [[0.7,0.19],[0.51,-0.08],[0.62,0.14],[0.48,0]]) {
              const location = new three.Vector3(seat.position[0] + Math.sin(seat.rotationY)*z, seat.position[1]+y, seat.position[2] + Math.cos(seat.rotationY)*z);
              const ndc = location.project(camera);
              if (Math.abs(ndc.x) > 0.94 || Math.abs(ndc.y) > 0.94 || ndc.z < -1 || ndc.z > 1) continue;
              const x = Math.round(rect.left + ((ndc.x+1)/2)*rect.width);
              const py = Math.round(rect.top + ((1-ndc.y)/2)*rect.height);
              if (py < 0 || py >= innerHeight || document.elementFromPoint(x,py) !== canvas) continue;
              ray.setFromCamera(new three.Vector2((x-rect.left)/rect.width*2-1,1-(py-rect.top)/rect.height*2),camera);
              const intersection = ray.intersectObject(root,true)[0];
              if (intersection?.object.name.startsWith('Seat ') && intersection?.instanceId === index) return {point:[x,py], id:seat.id, eye:seat.eyePosition};
            }
          }
          return null;
        }
      };
    })()`);
    if (scenario)
      return await scenario({
        ev,
        send,
        ws,
        errors,
        hooks,
        mouse,
        clickPoint,
        clickButton,
        waitMode,
        seatId,
        pose,
        rect,
        selectSeat,
        setMetrics,
      });
    if (process.env.STAGEVIEW_NO_SCREENSHOTS !== '1')
      await mkdir('docs/references/phase-03', { recursive: true });
    await waitMode('Overview');
    const initialPose = await pose();
    const initialListeners = await eventListeners();
    assert.equal(initialPose.fov, 38);
    await clickButton('Grid');
    assert.equal(
      await ev(
        '[...document.querySelectorAll("button")].find(button => button.textContent.trim() === "Grid").getAttribute("aria-pressed")',
      ),
      'true',
    );
    await clickButton('Grid');
    await clickButton('Debug');
    await until(
      () =>
        ev(
          'document.querySelector("#preview-debug dd")?.textContent.match(/[0-9]+/)?.[0]',
        ),
      'debug FPS',
    );
    await clickButton('Debug');
    assert.equal(
      await ev('document.querySelector("#preview-debug").hidden'),
      true,
    );
    await clickButton('VIP Floor');
    await waitMode('VIP Floor');
    assert(!same(initialPose.position, (await pose()).position));
    const stageSide = await selectSeat(
      { section: 'vip-floor', status: 'AVAILABLE', first: true },
      true,
    );
    assert.match(
      await ev('document.querySelector(".seat-facts").innerText'),
      /Stage|stage/,
    );
    assert.deepEqual(await order(), []);
    const sectionPose = await pose();
    await capture('seat-selection');
    await clickButton('View from seat');
    await waitMode('Seat view');
    const eye = await pose();
    assert(
      same(eye.position, stageSide.eye),
      'camera is at the exact eye height and world position',
    );
    assert.equal(eye.fov, 65);
    assert(eye.stageAlignment > 0.999999);
    await capture('seat-view-vip');

    await ev('window.scrollTo(0,0)');
    const box = await rect();
    for (let index = 0; index < 9; index++)
      await drag(box.x + 170, box.y + 270, 204, index === 0 ? 70 : 0);
    const afterMouse = await pose();
    await send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'ArrowRight',
      code: 'ArrowRight',
    });
    await send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'ArrowRight',
      code: 'ArrowRight',
    });
    const rotated = await pose();
    assert(
      !same(afterMouse.quaternion, rotated.quaternion),
      'arrow keyboard look',
    );
    assert(same(rotated.position, eye.position));
    assert(!same(rotated.quaternion, eye.quaternion));
    await clickButton('Reset sightline');
    assert((await pose()).stageAlignment > 0.999999);
    await clickButton('Back to map');
    await waitMode('VIP Floor');
    const restored = await pose();
    assert(
      same(restored.position, sectionPose.position) &&
        same(restored.quaternion, sectionPose.quaternion),
      'map camera restored exactly',
    );
    assert.equal(await seatId(), stageSide.id);
    await clickButton('Add to order');
    assert.deepEqual(await order(), [stageSide.id]);
    const warmedGeometries = (await pose()).geometries;

    for (const [name, id] of [
      ['Premium Floor', 'premium-floor'],
      ['Left Grandstand', 'left-grandstand'],
      ['Right Grandstand', 'right-grandstand'],
      ['Rear Grandstand', 'rear-grandstand'],
    ]) {
      await clickButton(name);
      await waitMode(name);
      const hit = await selectSeat({
        section: id,
        status: 'AVAILABLE',
        high: id !== 'premium-floor',
      });
      await clickButton('Add to order');
      if (id === 'rear-grandstand') {
        await clickButton('View from seat');
        await waitMode('Seat view');
        assert(same((await pose()).position, hit.eye) && hit.eye[1] > 4);
        await capture('seat-view-grandstand');
        await clickButton('Back to map');
        await waitMode(name);
      }
    }
    assert.equal((await order()).length, 5);
    const held = await selectSeat({
      section: 'rear-grandstand',
      status: 'HELD',
    });
    assert.equal(
      await ev(
        '[...document.querySelectorAll("button")].find(b => b.textContent.trim() === "Add to order").disabled',
      ),
      true,
    );
    await clickButton('View from seat');
    await waitMode('Seat view');
    assert(same((await pose()).position, held.eye));
    await clickButton('Next seat');
    await waitMode('Seat view');
    assert.equal(await seatId(), stageSide.id);
    await clickButton('Next seat');
    await waitMode('Seat view');
    assert.equal(await seatId(), (await order())[1]);
    await clickButton('Previous seat');
    await waitMode('Seat view');
    assert.equal(await seatId(), stageSide.id);
    await clickButton('Back to map');
    await waitMode('Rear Grandstand');

    for (const status of ['SOLD', 'BLOCKED']) {
      await selectSeat({ section: 'rear-grandstand', status });
      assert.equal(
        await ev(
          '[...document.querySelectorAll("button")].find(b => b.textContent.trim() === "Add to order").disabled',
        ),
        true,
      );
    }
    await selectSeat({
      section: 'rear-grandstand',
      status: 'AVAILABLE',
      except: await order(),
    });
    await clickButton('Add to order');
    assert.equal((await order()).length, 6);
    await selectSeat({
      section: 'rear-grandstand',
      status: 'AVAILABLE',
      except: await order(),
    });
    await clickButton('Add to order');
    assert.equal((await order()).length, 6);
    await until(
      () =>
        ev(
          'document.querySelector(".seat-notice")?.textContent.includes("6 seats")',
        ),
      'limit notice',
    );
    await clickButton('Remove ' + (await order())[0]);
    assert.equal((await order()).length, 5);
    await clickButton('Clear all');
    assert.deepEqual(await order(), []);

    await ev('window.scrollTo(0,0)');
    const beforeDrag = await selectSeat({ section: 'rear-grandstand' });
    const start = await pose();
    await drag(...beforeDrag.point, 90, -27);
    assert.equal(await seatId(), beforeDrag.id);
    assert(!same(start.position, (await pose()).position));
    await clickButton('Left Grandstand');
    await clickButton('Right Grandstand');
    await clickButton('Reset view');
    await waitMode('Overview');
    assert(same(initialPose.position, (await pose()).position));
    assert.equal((await pose()).arena, initialPose.arena);
    assert.equal((await pose()).seatMesh, initialPose.seatMesh);

    await send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    await setMetrics(390, 844, true);
    await send('Emulation.setTouchEmulationEnabled', {
      enabled: true,
      maxTouchPoints: 2,
    });
    await until(async () => (await pose()).width < 400, 'responsive canvas');
    await clickButton('Top view');
    await waitMode('Overview');
    await ev('window.scrollTo(0,0)');
    const mobile = await target({
      section: 'premium-floor',
      status: 'AVAILABLE',
      except: [await seatId()],
    });
    assert(mobile, 'visible mobile seat');
    const [mx, my] = mobile.point;
    await touch('touchStart', [{ x: mx, y: my, id: 1 }]);
    await touch('touchEnd', []);
    await until(
      async () => (await seatId()) === mobile.id,
      'mobile tap exact Seat ID',
    );
    await touch('touchStart', [{ x: mx, y: my, id: 1 }]);
    await touch('touchMove', [{ x: mx + 48, y: my - 13, id: 1 }]);
    await touch('touchEnd', []);
    assert.equal(await seatId(), mobile.id);
    await touch('touchStart', [
      { x: mx - 14, y: my, id: 1 },
      { x: mx + 14, y: my, id: 2 },
    ]);
    await touch('touchMove', [
      { x: mx - 31, y: my, id: 1 },
      { x: mx + 31, y: my, id: 2 },
    ]);
    await touch('touchEnd', []);
    assert.equal(await seatId(), mobile.id);
    const mobileOverview = await pose();
    await capture('mobile-seat-selection');
    await clickButton('Seat view');
    assert.equal(
      await mode(),
      'Seat view',
      'reduced motion applies immediately',
    );
    await ev('window.scrollTo(0,0)');
    const mobileBox = await rect();
    const px = mobileBox.x + mobileBox.width / 2;
    const py = mobileBox.y + mobileBox.height / 2;
    const mobileEye = await pose();
    await touch('touchStart', [{ x: px, y: py, id: 1 }]);
    await touch('touchMove', [{ x: px + 68, y: py + 24, id: 1 }]);
    await touch('touchEnd', []);
    assert(same((await pose()).position, mobile.eye));
    assert(!same((await pose()).quaternion, mobileEye.quaternion));
    await capture('seat-view-mobile');
    await clickButton('Back to map');
    await waitMode('Overview');
    assert.equal(await seatId(), mobile.id);
    assert(
      same((await pose()).position, mobileOverview.position),
      'mobile map camera restored',
    );
    assert.equal((await pose()).seatMesh, initialPose.seatMesh);
    assert((await pose()).geometries <= warmedGeometries + 3);
    assert.deepEqual(
      await eventListeners(),
      initialListeners,
      'canvas and window listener counts/types stay unchanged',
    );
    console.log(
      'PASS camera and selection, 5 sections, 3 categories and all inventory states, order and rapid transition, mouse and touch, scene/seat mesh identity and geometry count.',
    );
    console.log('Chrome:', await ev('navigator.userAgent'));
    console.log(
      'Renderer:',
      await ev(
        `(() => { const gl = document.querySelector('canvas').getContext('webgl2'); const ext = gl.getExtension('WEBGL_debug_renderer_info'); return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })()`,
      ),
    );
    console.log(
      'Renderer geometries (initial / final):',
      initialPose.geometries,
      (await pose()).geometries,
    );
    assert.deepEqual(errors, []);
  } finally {
    ws.close();
  }
}

async function withChrome(scenario) {
  const profile = await mkdtemp(
    join(await realpath(tmpdir()), 'stageview-phase03-chrome-'),
  );
  console.log('Chrome profile:', profile);
  const chrome = spawn(
    process.env.STAGEVIEW_CHROME_PATH ||
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
    [
      '--headless=new',
      '--remote-debugging-port=0',
      '--user-data-dir=' + profile,
      '--enable-gpu',
      '--use-angle=d3d11',
      '--no-first-run',
      'about:blank',
    ],
    { windowsHide: true, stdio: 'ignore' },
  );
  try {
    await verify(profile, scenario);
  } finally {
    if (chrome.exitCode === null && chrome.signalCode === null && chrome.pid) {
      const stopped = once(chrome, 'exit');
      chrome.kill();
      await stopped;
    }
    const resolved = await realpath(profile);
    if (
      dirname(resolved) === (await realpath(tmpdir())) &&
      basename(resolved).startsWith('stageview-phase03-chrome-')
    ) {
      await rm(resolved, { recursive: true, force: true, maxRetries: 5 });
    }
  }
}
module.exports = { withChrome, until };
if (require.main === module)
  withChrome().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });

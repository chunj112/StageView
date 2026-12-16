
const assert = require('node:assert/strict');
const { mkdir, writeFile } = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const { join } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { withChrome, until } = require('./phase03-browser.cjs');

const base = process.env.STAGEVIEW_3D07_URL || 'http://127.0.0.1:5193';
const live = process.env.STAGEVIEW_3D07_LIVE === '1';
const visualOnly = process.env.STAGEVIEW_3D07_VISUAL_ONLY === '1';
const booking = base + '/events/midnight-frequencies/booking';
const output = process.env.STAGEVIEW_3D07_EVIDENCE_DIR || 'docs/renders/3d07';
const floor = live ? 'vip-floor-B-1-1' : 'vip-floor-A-1-1';
const stand = 'left-grandstand-A-1-1';
const edges = {
  'rear-grandstand-A-1-1': 'left-grandstand-D-2-10',
  'rear-grandstand-D-1-10': 'right-grandstand-A-2-1',
};
const layout = require('../assets/export/stageview-3d06/layout.stageview-arena-v1.json');
const args = JSON.stringify;
const manual = (mode) => 'document.querySelector(".sv-canvas")?.dataset.venueMode === ' + args(mode);

async function scenario({ ev, send, mouse, clickPoint, clickButton, errors, setMetrics }) {
  const wait = (expression, label) => until(() => ev(expression), label);
  const assetReady = () => wait(
    'document.querySelector(".sv-canvas")?.dataset.arenaAsset === "ready" && document.querySelector(".sv-canvas")?.dataset.arenaPending === "false"',
    'all arena assets for mode',
  );
  const mode = value => wait(manual(value), value);
  const focused = id => wait('Boolean(document.querySelector(' + args('[data-seat-id="' + id + '"]') + '))', id);
  const text = (selector, value, label) =>
    wait('document.querySelector(' + args(selector) + ')?.textContent.includes(' + args(value) + ')', label);

  async function screenshot(name) {
    await delay(175);
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(output, name + '.png'), data, {
      encoding: 'base64', flag: visualOnly ? 'wx' : 'w',
    });
  }

  async function input(selector, value) {
    await ev('(() => {const el = document.querySelector(' + args(selector) + ');' +
      ' const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;' +
      ' Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ' + args(value) + ');' +
      ' el.dispatchEvent(new Event("input", { bubbles: true }));' +
      ' el.dispatchEvent(new Event("change", { bubbles: true })); })()');
  }

  const quality = value => input('select[aria-label="Chất lượng đồ họa"]', value);
  async function filter(code) {
    await clickButton('Bộ lọc');
    await input('#seat-code', code);
    await ev('Array.from(document.querySelectorAll("button")).find(b => /^Xem \\d+ ghế phù hợp/.test(b.textContent))?.click()');
  }

  async function sceneHarness() {
    await ev('window.__approvedTest = null');
    await ev("(async () => { " +
      "const dependency = part => performance.getEntriesByType('resource').find(e => e.name.includes(part))?.name;" +
      "const fiber = await import(dependency('/@react-three_fiber.js?'));" +
      "const Three = await import(dependency('/three.js?'));" +
      "const Vec = a => new Three.Vector3(...a);" +
      "const state = () => fiber._roots.get(document.querySelector('.sv-canvas canvas')).store.getState();" +
      "const canvas = () => state().gl.domElement;" +
      "const layout = " + args(layout) + ";" +
      "function xy(p) { const rect=canvas().getBoundingClientRect(); const n=p.clone().project(state().camera);" +
      "return [rect.left+(n.x+1)*rect.width/2,rect.top+(1-n.y)*rect.height/2]; }" +
      "const arena = () => state().scene.getObjectByName('StageView indoor arena');" +
      "function point(id) { const seat=layout.seats.find(s=>s.id===id); const ray=new Three.Raycaster();" +
      "const rect=canvas().getBoundingClientRect(); state().scene.updateMatrixWorld(true);" +
      "for(const y of [.84,.68,.56,.46,.32]) for(const z of [.18,.09,0,-.12,-.2]) for(const x of [0,-.12,.12]) {" +
      "const [a,b] = xy(Vec([x,y,z]).applyAxisAngle(Vec([0,1,0]),seat.rotationY).add(Vec(seat.position)));" +
      "if(a<rect.left||a>rect.right||b<rect.top||b>rect.bottom) continue;" +
      "ray.setFromCamera(new Three.Vector2(2*(a-rect.left)/rect.width-1,1-2*(b-rect.top)/rect.height),state().camera);" +
      "const front=ray.intersectObject(arena(),true)[0];" +
      "if(front?.object.userData.seatIds?.[front.instanceId]===id) return [a,b,front.instanceId,front.object.userData.blockId];} return null; }" +
      "function block(id) {const {min,max}=layout.blocks.find(b=>b.id===id).bounds;" +
      "return xy(Vec(min.map((x,i)=>(x+max[i])/2)));}" +
      "function pose() {const {camera,gl}=state();const info=gl.getContext().getExtension('WEBGL_debug_renderer_info');" +
      "return {eye:camera.position.toArray(), direction:camera.getWorldDirection(new Three.Vector3()).toArray()," +
      "roof:!!arena().getObjectByName('Approved asset | roof')," +
      "width:canvas().clientWidth,dpr:gl.getPixelRatio()," +
      "renderer:info&&gl.getContext().getParameter(info.UNMASKED_RENDERER_WEBGL)};}" +
      "async function measure() {const hits=[]; const started=performance.now();let last=started;" +
      "await new Promise(resolve=>{function frame(t){state().invalidate(); if(t>last){hits.push(t-last);last=t;}" +
      "if(t-started>1800)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);});" +
      "hits.sort((a,b)=>a-b);const {gl}=state();return {fps:hits.length*1000/(last-started)," +
      "medianFrameMs:hits[Math.floor(hits.length/2)],p95FrameMs:hits[Math.floor(hits.length*.95)]," +
      "calls:gl.info.render.calls,triangles:gl.info.render.triangles," +
      "geometries:gl.info.memory.geometries,textures:gl.info.memory.textures,heapBytes:performance.memory?.usedJSHeapSize};}" +
      "window.__approvedTest={pose,point,block,measure}; })()");
  }

  async function openBlock(id) {
    const point = await ev('window.__approvedTest.block(' + args(id) + ')');
    await mouse('mouseMoved', ...point);
    await text('.sv-booking-hover', id.split('-').at(-1), 'block hover ' + id);
    await clickPoint(...point);
    await mode('SECTION_FOCUS');
    await assetReady();
    await text('.sv-booking-side', 'Block ' + id.split('-').at(-1), 'selected block ' + id);
  }

  async function clickSeat(id) {
    const spot = await until(() => ev('window.__approvedTest.point(' + args(id) + ')'), 'visible seat ' + id);
    assert.equal(spot[2], 0, 'both selected test seats use instance zero');
    await clickPoint(spot[0], spot[1]);
    await focused(id);
    await mode('FIRST_PERSON');
    await assetReady();
    const pose = await ev('window.__approvedTest.pose()');
    assert(pose.eye.every((x, index) => Math.abs(x - layout.seats.find(s => s.id === id).eyePosition[index]) < 1e-5));
    assert(pose.roof);
    return pose;
  }

  async function previewApprovedVip() {
    const id = 'vip-floor-A-1-9';
    const button = '[data-list-seat="' + id + '"]';
    await clickButton('Danh sách');
    await filter(id);
    await wait('Boolean(document.querySelector(' + args(button) + '))', 'approved VIP in list');
    await ev('document.querySelector(' + args(button) + ').click()');
    await clickButton('Xem góc nhìn');
    await mode('FIRST_PERSON');
    await assetReady();
    const pose = await ev('window.__approvedTest.pose()');
    assert(pose.roof);
    assert(pose.eye.every((value, index) =>
      Math.abs(value - layout.seats.find(seat => seat.id === id).eyePosition[index]) < 1e-5));
    await screenshot('vip-same-seat');
  }

  if (visualOnly) assert(!live, 'Read-only visual check uses mock checkout only');
  if (live) {
    const email = 'stageview-3d07-' + randomUUID() + '@example.test';
    await wait('Boolean(document.querySelector("#account-name"))', 'registration form');
    await input('#account-name', 'StageView QA');
    await input('#account-email', email);
    await input('#account-phone', '0900000000');
    await input('#account-password', 'Synthetic-only-' + randomUUID());
    await ev('document.querySelector("form button[type=submit]").click()');
    await until(() => ev('!location.pathname.startsWith("/register")'), 'synthetic registration');
    assert(errors.every(entry => /status of 401/.test(String(entry))), 'only anonymous authentication probe before registration');
    errors.length = 0;
    await send('Page.navigate', { url: booking });
  }

  await setMetrics(1440, 920);
  await assetReady();
  await wait('!document.querySelector(".sv-booking-live")', 'inventory');
  await sceneHarness();
  await mode('ARENA_OVERVIEW');
  if (visualOnly) {
    await previewApprovedVip();
    assert.equal(await ev('document.querySelectorAll(".sv-cart-seats li").length'), 0);
    assert.deepEqual(errors, []);
    console.log('PASS approved VIP eye, visible roof and empty cart after preview');
    return;
  }
  const loadedAt = await ev('Math.round(performance.now())');
  assert.equal((await ev('window.__approvedTest.pose()')).roof, false);
  await screenshot(live ? 'live-overview' : 'overview');
  const desktop = await ev('window.__approvedTest.measure()');
  await openBlock(floor.split('-').slice(0, -2).join('-'));
  await screenshot(live ? 'live-section' : 'section');
  await filter(floor);
  await quality('HIGH');
  await assetReady();
  const first = await clickSeat(floor);
  assert.equal(await ev('document.querySelectorAll(".sv-cart-seats li").length'), 0, 'preview does not confirm or hold');
  const viewport = await ev('(() => {const r=document.querySelector(".sv-canvas canvas").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];})()');
  await clickPoint(...viewport);
  const beforeOrbit = await ev('window.__approvedTest.pose()');
  for (let i = 0; i < 74; i++)
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 });
  const afterOrbit = await until(async () => {
    const pose = await ev('window.__approvedTest.pose()');
    return pose.direction.every((value, index) => Math.abs(value - beforeOrbit.direction[index]) < .01) && pose;
  }, 'settled keyboard rotation');
  assert.deepEqual(afterOrbit.eye, beforeOrbit.eye);
  assert(afterOrbit.direction.every((value, index) => Math.abs(value - beforeOrbit.direction[index]) < .01));
  for (let i = 0; i < 11; i++)
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 });
  await until(async () => (await ev('window.__approvedTest.pose()')).direction[1] > .45, 'settled upward look');
  await screenshot(live ? 'live-ceiling' : 'ceiling');
  await clickButton('Đặt lại hướng nhìn');
  await screenshot(live ? 'live-vip' : 'vip');
  const desktopSeated = await ev('window.__approvedTest.measure()');
  await clickButton('Xác nhận ghế');
  await text('.sv-cart-seats', floor, 'confirmed floor');
  await clickButton('Quay lại sơ đồ');
  await mode('SECTION_FOCUS');
  await clickButton('Danh sách');
  await text('[data-list-seat="' + floor + '"]', 'Đã chọn', 'floor ID agrees with list');
  await clickButton('3D');
  await clickButton('Toàn cảnh');
  await mode('ARENA_OVERVIEW');
  await filter('');
  await openBlock('left-grandstand-A');
  await filter(stand);
  await quality('LOW');
  await assetReady();
  await clickSeat(stand);
  await clickButton('Xác nhận ghế');
  await text('.sv-cart-seats', stand, 'confirmed grandstand');
  await text('.sv-cart-seats', floor, 'cart stable');
  if (live) {
    const request = (path, init) => fetch(base + '/api' + path, {
      ...init, headers: { Origin: base, ...init?.headers },
    });
    const response = await request('/auth/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'StageView Rival QA', email: randomUUID() + '@example.test',
        phone: '0900000001', password: 'Synthetic-only-' + randomUUID() }),
    });
    assert.equal(response.status, 201, await response.clone().text());
    const cookie = response.headers.getSetCookie()[0].split(';')[0];
    const eventId = 'midnight-frequencies';
    const snapshot = await request('/events/' + eventId + '/seats').then(r => r.json());
    const seatId = snapshot.seats.find(item => item.seatId === stand).eventSeatId;
    const hold = await request('/holds', {
      method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() },
      body: JSON.stringify({ eventId, eventSeatIds: [seatId] }),
    });
    assert.equal(hold.status, 201, await hold.clone().text());
    const holdId = (await hold.json()).id;
    try {
      await text('.sv-booking-live[role=alert]', 'bị giữ hoặc bán', 'Socket.IO hold notice');
      assert((await ev('window.__approvedTest.pose()')).eye.every((value, i) =>
        Math.abs(value - layout.seats.find(s => s.id === stand).eyePosition[i]) < 1e-5));
      await mode('FIRST_PERSON');
    } finally {
      assert.equal((await request('/holds/' + holdId, { method: 'DELETE', headers: { Cookie: cookie } })).status, 200);
    }
    await wait('!document.querySelector(".sv-booking-live[role=alert]")', 'Socket.IO release notice');
  }
  await clickButton('Quay lại sơ đồ');
  await mode('SECTION_FOCUS');
  await clickButton('Danh sách');
  await text('[data-list-seat="' + stand + '"]', 'Đã chọn', 'grandstand ID agrees with list');
  await clickButton('3D');
  await clickButton('Toàn cảnh');
  await mode('ARENA_OVERVIEW');

  for (const [id, by] of Object.entries(edges)) {
    await clickButton('Danh sách');
    await filter(id);
    await ev('Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes(' + args(id) +
      ') && b.closest(".sv-seat-list"))?.click()');
    await focused(id);
    await clickButton('Xem góc nhìn');
    await mode('FIRST_PERSON');
    await assetReady();
    await wait('document.querySelector("[data-visibility-blockers]")?.dataset.visibilityBlockers === ' + args(JSON.stringify([by, by])), 'matching Blueprint targets for ' + id);
    await screenshot((live ? 'live-' : '') + id);
    await clickButton('Quay lại sơ đồ');
    await mode('ARENA_OVERVIEW');
  }
  if (!live) {
    await previewApprovedVip();
    await clickButton('Quay lại sơ đồ');
    await mode('ARENA_OVERVIEW');
  }
  await filter('');
  await setMetrics(390, 844, true);
  await quality('AUTO');
  await wait('document.documentElement.scrollWidth <= innerWidth', 'no horizontal overflow');
  await delay(300);
  const mobile = await ev('window.__approvedTest.measure()');
  await screenshot(live ? 'live-mobile' : 'mobile');
  await ev('document.querySelector(".sv-viewer-stage").scrollIntoView({block:"center"})');
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
  const [mobileX, mobileY] = await ev('window.__approvedTest.block("vip-floor-A")');
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: mobileX, y: mobileY }] });
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await mode('SECTION_FOCUS');
  await clickButton('Xem góc nhìn ghế trên điện thoại');
  await mode('FIRST_PERSON');
  await assetReady();
  const mobileBefore = await ev('window.__approvedTest.pose()');
  const [touchX, touchY] = await ev('(() => {const r=document.querySelector(".sv-canvas canvas").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];})()');
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: touchX, y: touchY }] });
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touchX+65, y: touchY+20 }] });
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const mobileAfter = await until(async () => {
    const pose = await ev('window.__approvedTest.pose()');
    return pose.direction.some((value, index) => Math.abs(value - mobileBefore.direction[index]) > .01) && pose;
  }, 'touch changes view direction');
  assert.deepEqual(mobileAfter.eye, mobileBefore.eye);
  assert.notDeepEqual(mobileAfter.direction, mobileBefore.direction);
  const mobileSeated = await ev('window.__approvedTest.measure()');
  await screenshot(live ? 'live-mobile-seat' : 'mobile-seat');
  await clickButton('Quay lại sơ đồ');
  await mode('SECTION_FOCUS');
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await setMetrics(1440, 920);
  const assetRequests = await ev('performance.getEntriesByType("resource").filter(r => r.name.includes("/models/stageview-3d06/") && r.name.endsWith(".glb")).map(r => r.name.split("/").at(-1))');
  assert.equal(new Set(assetRequests).size, assetRequests.length, 'camera and preset changes reuse cached GLBs');
  await clickButton('Tiếp tục đặt vé');
  await until(() => ev('location.pathname.startsWith("/checkout/")'), 'checkout real UI');
  await text('main', floor, 'checkout floor');
  await text('main', stand, 'checkout grandstand');
  await screenshot(live ? 'live-checkout' : 'checkout');
  if (live) {
    await clickButton('Hủy giữ chỗ');
    await text('main', 'Đơn demo đã hủy', 'cancel synthetic hold');
  }
  const unexpected = errors.filter(entry => !JSON.stringify(entry).includes('WebGL context was lost'));
  assert.deepEqual(unexpected, []);
  const metrics = { browser: await ev('navigator.userAgent'), renderer: first.renderer,
    initialReadyMs: loadedAt, uniqueGlbRequests: assetRequests.length,
    desktop, desktopSeated, mobile, mobileSeated, mobileViewport: [390, 844] };
  await writeFile(join(output, live ? 'live-benchmark.json' : 'benchmark.json'), JSON.stringify(metrics, null, 2) + '\n');
  console.log('PASS booking, batch index zero, camera, selected seats, visibility and checkout', metrics);
}
scenario.startUrl = live ? base + '/register' : booking;

mkdir(output, { recursive: true }).then(() => withChrome(scenario)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});

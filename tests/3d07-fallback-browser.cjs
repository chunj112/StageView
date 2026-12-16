
const assert = require('node:assert/strict');
const { mkdir, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { withChrome, until } = require('./phase03-browser.cjs');

const base = process.env.STAGEVIEW_3D07_URL || 'http://127.0.0.1:5193';
const booking = base + '/events/midnight-frequencies/booking';
const output = process.env.STAGEVIEW_3D07_EVIDENCE_DIR || 'docs/renders/3d07';

async function scenario({ ev, send, clickButton, setMetrics }) {
  const wait = (expression, name) => until(() => ev(expression), name);
  const asset = state => wait(
    'document.querySelector(".sv-canvas")?.dataset.arenaAsset === ' + JSON.stringify(state),
    'arena ' + state,
  );
  await send('Network.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Network.setBlockedURLs', { urls: ['*/models/stageview-3d06/arena.glb'] });
  await send('Page.navigate', { url: booking });
  await asset('fallback');
  await ev('Array.from(document.querySelectorAll(".sv-arena-alternatives button")).find(b=>b.textContent==="Chọn trên sơ đồ 2D").focus()');
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  await wait('Boolean(document.querySelector("[data-map-seat]"))', 'usable 2D map');
  assert.equal(await ev('document.activeElement.id'), 'booking-mode-2d');
  const id = 'vip-floor-A-1-1';
  await ev(`document.querySelector('[data-map-seat="${id}"]').dispatchEvent(new MouseEvent('click', {bubbles:true}))`);
  await wait(`document.querySelector('[data-seat-id]')?.dataset.seatId === '${id}'`, '2D selected Seat ID');
  await clickButton('Danh sách');
  await wait(`document.querySelector('[data-list-seat="${id}"]')?.getAttribute('aria-pressed') === 'true'`, 'same focused seat in list');
  assert.equal(await ev('document.querySelectorAll(".sv-cart-seats li").length'), 0);
  await clickButton('3D');
  await send('Network.setBlockedURLs', { urls: [] });
  await clickButton('Thử lại mô hình');
  await asset('ready');

  const mismatch = await send('Page.addScriptToEvaluateOnNewDocument', {
    source: 'window.testMismatch=true; const originalFetch=window.fetch;' +
      'window.fetch=async (...args)=>{const res=await originalFetch(...args);' +
      'if(window.testMismatch&&String(args[0]).endsWith("/asset-manifest.json")){' +
      'return Response.json({...await res.json(),layoutVersion:"fixture-mismatch"});}return res;};',
  });
  await send('Page.navigate', { url: booking });
  await asset('mismatch');
  await clickButton('Danh sách');
  await wait('Boolean(document.querySelector("[data-list-seat]"))', 'list during mismatch');
  await ev('document.querySelector("[data-list-seat=\\"vip-floor-A-1-1\\"]").click()');
  await wait('Boolean(document.querySelector("[data-seat-id]"))', 'focus by ID during mismatch');
  assert(await ev('(() => {const b=Array.from(document.querySelectorAll("button")).filter(b=>b.textContent.trim()==="Xác nhận ghế");return b.length>0 && b.every(x=>x.disabled)})()'));
  await ev('window.testMismatch=false');
  await clickButton('Đồng bộ lại');
  await asset('ready');
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: mismatch.identifier });

  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: 'const context = HTMLCanvasElement.prototype.getContext; ' +
      'HTMLCanvasElement.prototype.getContext = function(kind, ...args) { ' +
      'return kind === "webgl2" ? null : context.call(this,kind,...args); };',
  });
  await send('Page.navigate', { url: booking });
  await wait('document.querySelector(".sv-fallback")?.textContent.includes("WebGL không khả dụng")', 'list fallback without WebGL');
  await wait('Boolean(document.querySelector("[data-list-seat]"))', 'no-WebGL booking list');
  await setMetrics(360, 800, true);
  await wait('innerWidth===360 && document.documentElement.scrollWidth <= innerWidth', '360px fallback without overflow');
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(output, 'webgl-fallback.png'), data, { encoding: 'base64', flag: 'wx' });
  await clickButton('Chọn trên sơ đồ 2D');
  await wait('Boolean(document.querySelector("[data-map-seat]"))', 'no-WebGL return to 2D');
  console.log('PASS broken GLB, retry, physical-version mismatch purchase lock, resync and non-WebGL fallback');
}
scenario.startUrl = booking;

mkdir(output, { recursive: true }).then(() => withChrome(scenario)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});

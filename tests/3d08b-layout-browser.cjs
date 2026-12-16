const assert = require('node:assert/strict');
const { mkdir, writeFile } = require('node:fs/promises');
const { withChrome, until } = require('./phase03-browser.cjs');

const url = (process.env.STAGEVIEW_SITE_URL || 'http://127.0.0.1:5195') +
  '/events/midnight-frequencies/booking';
const output = process.env.STAGEVIEW_3D07_EVIDENCE_DIR || 'docs/references/3d08b';
const seat = 'vip-floor-A-1-1';

async function scenario({ ev, send, setMetrics, clickButton, clickPoint, errors }) {
  const wait = (expression, message) => until(() => ev(expression), message);
  const ready = 'document.querySelector(".sv-canvas")?.dataset.arenaAsset === "ready" && document.querySelector(".sv-canvas")?.dataset.arenaPending === "false"';
  const screenshot = async name => {
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(output + '/' + name + '.png', data, { encoding: 'base64', flag: 'wx' })
      .catch(error => { if (error.code !== 'EEXIST') throw error; });
  };
  await wait(ready, '3D arena');
  await setMetrics(360, 800, true);
  await clickButton('Danh sách');
  await clickButton('Bộ lọc');
  await ev(`(() => {
    const input = document.querySelector('#seat-code');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '${seat}');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await clickButton('Xem 1 ghế phù hợp');
  await wait('document.querySelector(".sv-booking-filter-count")?.textContent === "1"', 'active filter count');
  for (const width of [360, 390]) {
    await setMetrics(width, 844, true);
    await wait('innerWidth === ' + width, 'mobile viewport');
    const layout = await ev(`(() => {
      const group = document.querySelector('.sv-modes').getBoundingClientRect();
      const tools = document.querySelector('.sv-viewer-tools').getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth > innerWidth,
        row: Math.abs((group.top + group.bottom) - (tools.top + tools.bottom)) < 4,
        touch: Array.from(document.querySelectorAll('.sv-viewer-head button,.sv-mobile-actions button'))
          .every(button => button.getBoundingClientRect().height >= 44)
      };
    })()`);
    assert.deepEqual(layout, { overflow: false, row: true, touch: true }, width + ' px');
  }
  await ev(`document.querySelector('[data-list-seat="${seat}"]').click()`);
  await wait('document.querySelector(".sv-mobile-booking-price")?.textContent.includes("Giá ghế")', 'preview price');
  await clickButton('Xem góc nhìn ghế trên điện thoại');
  await wait('document.querySelector(".sv-canvas")?.dataset.venueMode === "FIRST_PERSON" && ' + ready, 'mobile POV');
  await ev('window.scrollTo(0,0)');
  await screenshot('mobile-booking-final');
  const primary = await ev(`(() => {
    const button = document.querySelector('.sv-mobile-actions .sv-primary');
    if (button.disabled || button.textContent.trim() !== 'Xác nhận ghế') throw Error('Missing mobile confirmation');
    const box = button.getBoundingClientRect();
    return [box.x + box.width / 2, box.y + box.height / 2];
  })()`);
  await clickPoint(...primary);
  await wait('document.querySelector(".sv-mobile-booking-summary")?.textContent.includes("1/6 ghế") && document.querySelector(".sv-mobile-booking-price")?.textContent.includes("Tổng tiền")', 'confirmed total');
  await clickButton('Chi tiết ghế');
  await wait('document.querySelector(".sv-sheet[open] .sv-cart-seats li")?.textContent.includes("' + seat + '")', 'seat in mobile sheet');
  await screenshot('mobile-sheet-final');
  assert.deepEqual(errors, []);
  console.log('PASS mobile 360/390 toolbar, touch targets, price, POV and order sheet.');
}
scenario.startUrl = url;
mkdir(output, { recursive: true }).then(() => withChrome(scenario)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});

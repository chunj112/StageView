const assert = require("node:assert/strict");
const { mkdir, writeFile } = require("node:fs/promises");
const { join } = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { withChrome, until } = require("./phase03-browser.cjs");

const base = process.env.STAGEVIEW_SITE_URL ?? "http://127.0.0.1:5173";
const output = "docs/references/phase-05";
async function scenario({ ev, send, errors, mouse, clickPoint, setMetrics }) {
  const path = () => ev("location.pathname");
  const waitPath = (pattern) =>
    until(async () => pattern.test(await path()), "route " + pattern);
  const has = (text) =>
    ev(
      'document.querySelector("main")?.innerText.includes(' +
        JSON.stringify(text) +
        ")",
    );
  const waitText = (text) => until(() => has(text), text);
  const go = async (target) => {
    await send("Page.navigate", { url: base + target });
    await waitPath(new RegExp("^" + target + "$"));
    await until(
      () =>
        ev(
          'document.readyState === "complete" && Boolean(document.querySelector("main"))',
        ),
      "rendered " + target,
    );
  };

  async function point(selector, label, scope = "") {
    return ev(`(() => {
      const label = ${JSON.stringify(label)};
      const found = [...document.querySelectorAll(${JSON.stringify(scope ? scope + " " + selector : selector)})].find(element => {
        if (!element.getClientRects().length || getComputedStyle(element).visibility === 'hidden') return false;
        return label === null || element.getAttribute('aria-label') === label || element.textContent.trim().replace(/\\s+/g,' ') === label;
      });
      if (!found) throw Error('Missing visible UI: ' + label + ' / ' + ${JSON.stringify(selector)});
      if (found.disabled) throw Error('Disabled UI: ' + label);
      found.scrollIntoView({block:'nearest',inline:'nearest'});
      const rect = found.getBoundingClientRect();
      return [Math.round(rect.left + rect.width/2), Math.round(rect.top + rect.height/2)];
    })()`);
  }
  async function click(label, scope = "") {
    await clickPoint(...(await point("button, a", label, scope)));
  }
  async function selectorClick(selector) {
    await clickPoint(...(await point(selector, null)));
  }
  async function tap(selector) {
    const [x, y] = await point(selector, null);
    await send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y, id: 1 }],
    });
    await send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
  }
  async function fill(id, value) {
    await selectorClick("#" + id);
    await send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "a",
      code: "KeyA",
      modifiers: 2,
      commands: ["selectAll"],
    });
    await send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "a",
      code: "KeyA",
      modifiers: 2,
    });
    await send("Input.insertText", { text: value });
  }
  async function capture(name) {
    if (process.env.STAGEVIEW_NO_SCREENSHOTS === "1") return;
    await ev("window.scrollTo(0, 0)");
    await mouse("mouseMoved", 5, 5);
    await ev("document.fonts.ready.then(() => true)");
    await delay(250);
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    await writeFile(join(output, name + ".png"), data, "base64");
  }

  async function bookingReady() {
    await until(
      () =>
        ev(
          'document.querySelector(".sv-canvas canvas[data-engine]")?.clientWidth > 180',
        ),
      "WebGL booking",
    );
    await waitText("Toàn cảnh arena");
  }
  const selected = () =>
    ev('document.querySelector("[data-seat-id]")?.dataset.seatId');
  async function customer(prefix, name) {
    await fill(prefix + "-name", name);
    await fill(prefix + "-email", "guest@example.test");
    await fill(prefix + "-phone", "0900000000");
  }

  await mkdir(output, { recursive: true });
  await waitText("Midnight");
  await until(
    () =>
      ev(
        'document.querySelector(".sv-hero img")?.complete && document.querySelector(".sv-hero img").naturalWidth > 10',
      ),
    "concert artwork",
  );
  await capture("desktop-home");
  await click("Khám phá concert");
  await waitPath(/^\/events\/midnight-frequencies$/);
  await capture("desktop-event");
  await click("Chọn ghế 3D");
  await waitPath(/\/booking$/);
  await bookingReady();
  const ratio = await ev(
    'document.querySelector(".sv-viewer").clientWidth / document.querySelector(".sv-booking-grid").clientWidth',
  );
  assert(
    ratio > 0.74 && ratio < 0.81,
    "Arena occupies about 75–80% of wide booking grid: " + ratio,
  );
  await capture("desktop-booking");
  await click("Toàn màn hình");
  await until(
    () =>
      ev(
        'Boolean(document.fullscreenElement?.classList.contains("sv-viewer") || document.querySelector(".sv-viewer-overlay"))',
      ),
    "fullscreen arena",
  );
  await click("Thoát toàn màn hình");
  await until(
    () =>
      ev(
        '!document.fullscreenElement && !document.querySelector(".sv-viewer-overlay")',
      ),
    "exit fullscreen",
  );

  await ev(`(() => {
    const section = document.querySelector('#booking-section');
    section.value='vip-floor';
    section.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
  await until(() => ev('document.querySelector(".sv-canvas").dataset.venueMode === "SECTION_FOCUS"'), 'VIP section focus');
  const target = await ev(`(async () => {
    const from = (part) => performance.getEntriesByType('resource').find(e => e.name.includes(part)).name;
    const three = await import(from('/three.js?'));
    const fiber = await import(from('/@react-three_fiber.js?'));
    const {seatsByInstance} = await import('/src/features/venue3d/seating/venueLayout.ts');
    const {demoInventory} = await import('/src/features/venue3d/seating/demoInventory.ts');
    const canvas = document.querySelector('canvas');
    const state = fiber._roots.get(canvas).store.getState();
    const scene = state.scene.getObjectByName('StageView indoor arena');
    const {camera} = state;
    camera.updateMatrixWorld();
    const bounds = canvas.getBoundingClientRect();
    const ray = new three.Raycaster();
    for (let i = 0; i < seatsByInstance.length; i++) {
      const seat = seatsByInstance[i];
      if (seat.category !== 'VIP' || demoInventory.get(seat.id).status !== 'AVAILABLE') continue;
      for (const [y,z] of [[0.73,0.2],[0.50,-0.08],[0.65,0.18]]) {
        const [a,b,c] = seat.position;
        const p = new three.Vector3(a + Math.sin(seat.rotationY)*z,b+y,c+Math.cos(seat.rotationY)*z).project(camera);
        const x = Math.round(bounds.left + (p.x+1)/2*bounds.width);
        const py = Math.round(bounds.top + (1-p.y)/2*bounds.height);
        if (document.elementFromPoint(x,py) !== canvas) continue;
        ray.setFromCamera(new three.Vector2((x-bounds.left)/bounds.width*2-1,1-(py-bounds.top)/bounds.height*2),camera);
        const first = ray.intersectObject(scene,true)[0];
        const picked = first?.object.userData.seatIds?.[first.instanceId] ??
          (first?.object.name.startsWith('Seat ') ? seatsByInstance[first.instanceId]?.id : undefined);
        if (picked === seat.id) return {id:seat.id,x,y:py};
      }
    }
    return null;
  })()`);
  assert(target);
  await clickPoint(target.x, target.y);
  await until(
    async () => (await selected()) === target.id,
    "3D seat selected with exact ID",
  );
  await click("2D");
  assert.equal(
    await ev(
      `document.querySelector('[data-map-seat="${target.id}"]')?.getAttribute('stroke')`,
    ),
    "#fff",
  );
  await click("Phóng to sơ đồ 2D");
  await click("Danh sách");
  await click("Bộ lọc");
  await fill("seat-code", target.id);
  await click("Xem 1 ghế phù hợp");
  await ev(`document.querySelector('[data-list-seat="${target.id}"]').focus()`);
  await send("Input.dispatchKeyEvent", {
    type: "keyDown",
    key: "Enter",
    code: "Enter",
    windowsVirtualKeyCode: 13,
  });
  await send("Input.dispatchKeyEvent", {
    type: "keyUp",
    key: "Enter",
    code: "Enter",
    windowsVirtualKeyCode: 13,
  });
  assert.equal(await selected(), target.id);
  await click("Xem góc nhìn");
  await waitText("Góc nhìn · " + target.id);
  await capture("desktop-seat-view");
  await click("Xác nhận ghế");
  await waitText("1/6 ghế");
  await click("Tiếp tục đặt vé");
  await waitPath(/^\/checkout\//);
  const desktopOrder = (await path()).split("/").at(-1);
  await customer("checkout", "Khách thử nghiệm");
  await selectorClick("form input[type=checkbox]");
  await capture("desktop-checkout");
  await click("Tiếp tục thanh toán");
  await waitPath(/^\/payment\//);
  await selectorClick("fieldset:nth-of-type(2) label:nth-of-type(2) input");
  await click("Xác nhận thanh toán demo");
  await waitText("Thanh toán demo thất bại.");
  await selectorClick("fieldset:nth-of-type(2) label:nth-of-type(1) input");
  await click("Xác nhận thanh toán demo");
  await waitPath(/^\/booking\/success\//);
  await waitText("Đặt vé demo thành công");
  await click("Xem vé của tôi");
  await waitPath(/^\/my-tickets$/);
  await click("Xem chi tiết");
  await waitPath(/^\/tickets\//);
  await until(
    () => ev('document.querySelector(".sv-qr")?.naturalWidth > 0'),
    "rendered demo QR",
  );
  assert(await has(target.id));
  await capture("desktop-ticket");

  await go("/events");
  await waitText("Tất cả sự kiện");
  await fill("event-search", "khongtimthay");
  await waitText("Không tìm thấy sự kiện");
  await go("/register");
  await waitText("Đăng ký demo");
  await customer("account", "Hồ sơ mẫu");
  await click("Tạo hồ sơ demo");
  await waitPath(/^\/profile$/);
  await waitText("Hồ sơ demo");
  await click("Thoát hồ sơ demo");
  await waitPath(/^\/login$/);
  await fill("account-email", "tester@example.test");
  await click("Vào tài khoản demo");
  await waitPath(/^\/profile$/);
  await go("/admin");
  await waitText("Quản trị demo");
  for (const tab of ["Concert", "Hạng vé, giá và ghế", "Đơn đặt vé", "Vé demo"])
    await click(tab);
  await waitText(target.id);

  for (const width of [1440, 1024, 768, 390, 360]) {
    await setMetrics(width, 900, width < 500);
    await go("/events/neon-sessions/booking");
    await bookingReady();
    assert.equal(
      await ev("document.documentElement.scrollWidth <= innerWidth"),
      true,
      "no horizontal overflow at " + width,
    );
  }
  await setMetrics(390, 844, true);
  await send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 2,
  });
  await go("/");
  await waitText("Midnight");
  await capture("mobile-home");
  await go("/events/neon-sessions");
  await click("Chọn ghế 3D");
  await bookingReady();
  await click("2D");
  await until(
    () => ev('document.querySelectorAll("[data-map-seat]").length === 1200'),
    "2D uses 1200 original seat instances",
  );
  await capture("mobile-map");
  const mobileId = await ev(`(() => {
    const items = [...document.querySelectorAll("[data-map-seat]")];
    return items.find(el => el.dataset.mapSeat.startsWith('vip-floor') && el.getAttribute('fill') !== '#727e96').dataset.mapSeat;
  })()`);
  await tap(`[data-map-seat="${mobileId}"]`);
  await until(
    () =>
      ev(
        'document.querySelector(".sv-mobile-actions")?.innerText.includes("Xác nhận ghế")',
      ),
    "sticky mobile confirmation",
  );
  await click("Xem góc nhìn ghế trên điện thoại");
  await waitText("Góc nhìn · " + mobileId);
  const bounds = await ev(
    'document.querySelector(".sv-canvas canvas").getBoundingClientRect().toJSON()',
  );
  const x = Math.round(bounds.x + bounds.width / 2),
    y = Math.round(bounds.y + bounds.height / 2);
  await send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y, id: 1 }],
  });
  await send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x + 45, y: y + 12, id: 1 }],
  });
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await capture("mobile-seat-view");
  await click("Xác nhận ghế", ".sv-mobile-actions");
  await click("Chi tiết ghế", ".sv-mobile-actions");
  await until(
    () =>
      ev(
        'document.querySelector("dialog[open]")?.classList.contains("sv-sheet")',
      ),
    "mobile bottom sheet",
  );
  await capture("mobile-bottom-sheet");
  await click("Tiếp tục đặt vé", "dialog");
  await waitPath(/^\/checkout\//);
  await customer("checkout", "Khách mobile mẫu");
  await selectorClick("form input[type=checkbox]");
  await click("Tiếp tục thanh toán");
  await waitPath(/^\/payment\//);
  await click("Xác nhận thanh toán demo");
  await waitPath(/^\/booking\/success\//);
  await click("Xem vé của tôi");
  await waitPath(/^\/my-tickets$/);
  await waitText(mobileId);
  await capture("mobile-tickets");

  await go("/events/neon-sessions/booking");
  await bookingReady();
  await click("Danh sách");
  const extraId = await ev(
    '[...document.querySelectorAll("[data-list-seat]")].find(element => element.textContent.includes("Còn trống"))?.dataset.listSeat',
  );
  assert(extraId);
  await selectorClick(`[data-list-seat="${extraId}"]`);
  await click("Xác nhận ghế", ".sv-mobile-actions");
  await click("Tiếp tục đặt vé", ".sv-mobile-actions");
  await waitPath(/^\/checkout\//);
  const unpaidOrder = (await path()).split("/").at(-1);
  const expired = await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `const realNow = Date.now; Date.now = () => realNow() + 3600000;`,
  });
  await go("/checkout/" + unpaidOrder);
  await waitText("Đơn demo đã hết hạn");
  await go("/booking/success/" + desktopOrder);
  await waitText("Đặt vé demo thành công");
  await send("Page.removeScriptToEvaluateOnNewDocument", {
    identifier: expired.identifier,
  });

  await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type === 'webgl2' ? null : getContext.call(this, type, ...args); };
  })()`,
  });
  await go("/events/midnight-frequencies/booking");
  await waitText("WebGL không khả dụng.");
  await until(
    () => ev('document.querySelectorAll("[data-list-seat]").length > 0'),
    "keyboard-accessible seats without WebGL",
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS desktop 3D → 2D/list → first person → confirmation → checkout → failed/retried payment → QR ticket; mobile 2D tap → first person touch → sticky confirmation → bottom sheet → checkout → paid result; 5 responsive widths, account/admin, searchable events and WebGL fallback.",
  );
  console.log("Chrome:", await ev("navigator.userAgent"));
}
scenario.startUrl = base + "/";
withChrome(scenario).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

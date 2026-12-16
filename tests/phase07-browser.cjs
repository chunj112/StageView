const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { io } = require("../backend/node_modules/socket.io-client");
const { until, withChrome } = require("./phase03-browser.cjs");

const base = process.env.STAGEVIEW_SITE_URL ?? "http://127.0.0.1:5177";
const eventId = "midnight-frequencies";
const adminEmail = process.env.STAGEVIEW_ADMIN_EMAIL;
const adminPassword = process.env.STAGEVIEW_ADMIN_PASSWORD;

async function scenario({ ev, send, clickPoint, errors, setMetrics }) {
  assert(
    adminEmail?.endsWith(".test") && adminPassword,
    "Start with synthetic Phase 07 staff credentials",
  );
  const customer = {
    name: "StageView browser QA",
    email: "browser-" + randomUUID().slice(0, 12) + "@example.test",
    phone: "0900000000",
    password: "Synthetic only " + randomUUID(),
  };
  async function clickExpression(expression) {
    await until(() => ev("Boolean(" + expression + ")"), expression);
    const xy = await ev(
      "(() => {const node=" +
        expression +
        ';node.scrollIntoView({block:"nearest"});const r=node.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()',
    );
    await clickPoint(...xy);
  }
  const selector = (value) =>
    clickExpression("document.querySelector(" + JSON.stringify(value) + ")");
  const label = (value) =>
    clickExpression(
      '[...document.querySelectorAll("a,button")].find(n=>n.getClientRects().length&&!n.disabled&&(n.textContent.trim() === ' +
        JSON.stringify(value) +
        '||n.getAttribute("aria-label")===' +
        JSON.stringify(value) +
        "))",
    );
  const path = (value) =>
    until(
      () => ev("location.pathname.startsWith(" + JSON.stringify(value) + ")"),
      value,
    );
  const text = (value) =>
    until(
      () =>
        ev(
          'document.querySelector("main")?.innerText.includes(' +
            JSON.stringify(value) +
            ")",
        ),
      value,
    );
  const go = async (value) => {
    await send("Page.navigate", { url: base + value });
    await path(value);
  };
  async function fill(id, value) {
    await selector("#" + id);
    await send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "a",
      modifiers: 2,
      commands: ["selectAll"],
    });
    await send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "a",
      modifiers: 2,
    });
    await send("Input.insertText", { text: value });
  }

  await text("Midnight");
  await label("Khám phá concert");
  await path("/events/" + eventId);
  await label("Chọn ghế 3D");
  await path("/events/" + eventId + "/booking");
  await ev("window.scrollTo(0,0)");
  await text("Toàn cảnh arena");
  await until(
    () => ev('Boolean(document.querySelector("canvas[data-engine]"))'),
    "WebGL arena",
  );
  await ev(`(() => {
    const section = document.querySelector('#booking-section');
    section.value='vip-floor';
    section.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
  await until(() => ev('document.querySelector(".sv-canvas").dataset.venueMode === "SECTION_FOCUS"'), "VIP section focus");
  const point = await until(
    () =>
      ev(String.raw`(async()=>{
    const r=(path)=>performance.getEntriesByType('resource').find(e=>e.name.includes(path))?.name;
    if(!r('/@react-three_fiber.js?')||!r('/three.js?'))return null;
    const [fiber,three,{seatsByInstance}]=await Promise.all([import(r('/@react-three_fiber.js?')),import(r('/three.js?')),import('/src/features/venue3d/seating/venueLayout.ts')]);
    const available=new Set((await fetch('/api/events/midnight-frequencies/seats').then(r=>r.json())).seats.filter(s=>s.status==='AVAILABLE').map(s=>s.seatId));
    const canvas=document.querySelector('canvas[data-engine]');
    const root=fiber._roots.get(canvas)?.store.getState();
    if(!root)return null;
    const {scene,camera}=root;camera.updateMatrixWorld();
    const arena=scene.getObjectByName('StageView indoor arena');
    if(!arena)return null;
    const rect=canvas.getBoundingClientRect();
    const ray=new three.Raycaster();
    for (const [i,s] of seatsByInstance.entries()) {
      if(s.category!=='VIP'||!available.has(s.id))continue;
      for(const [y,z] of [[.73,.2],[.50,-.08],[.65,.18]]){
        const p=new three.Vector3(s.position[0]+Math.sin(s.rotationY)*z,s.position[1]+y,s.position[2]+Math.cos(s.rotationY)*z).project(camera);
        const x=Math.round(rect.left+(p.x+1)*rect.width/2),py=Math.round(rect.top+(1-p.y)*rect.height/2);
        if(document.elementFromPoint(x,py)!==canvas)continue;
        ray.setFromCamera(new three.Vector2((x-rect.left)*2/rect.width-1,1-(py-rect.top)*2/rect.height),camera);
        const front=ray.intersectObject(arena,true)[0];
        const picked=front?.object.userData.seatIds?.[front.instanceId]??
          (front?.object.name.startsWith('Seat ')?seatsByInstance[front.instanceId]?.id:undefined);
        if(picked===s.id)return {id:s.id,x,y:py};
      }
    }
    return null;
  })()`),
    "select available VIP through ray picking",
  );
  await clickPoint(point.x, point.y);
  await until(
    () =>
      ev(
        'document.querySelector("[data-seat-id]")?.dataset.seatId===' +
          JSON.stringify(point.id),
      ),
    "correct picked Seat ID",
  );
  await text("Góc nhìn · " + point.id);
  await label("Xác nhận ghế");
  await label("Tiếp tục đặt vé");
  await path("/login");
  await label("Tạo hồ sơ demo");
  await path("/register");
  for (const [id, value] of Object.entries(customer))
    await fill("account-" + id, value);
  await selector("form button[type=submit]");
  await path("/events/" + eventId + "/booking");
  await text("Toàn cảnh arena");
  await label("Tiếp tục đặt vé");
  await path("/checkout/");
  await fill("checkout-name", customer.name);
  await fill("checkout-email", customer.email);
  await fill("checkout-phone", customer.phone);
  await selector("form input[type=checkbox]");
  await label("Tiếp tục thanh toán");
  await path("/payment/");
  await selector("#payment-scenario");
  await ev(
    '(() => { const el=document.querySelector("#payment-scenario"); el.value="DUPLICATE"; el.dispatchEvent(new Event("change",{bubbles:true})); })()',
  );
  const socket = io(base, { transports: ["websocket"] });
  try {
    await new Promise((resolve, reject) => {
      socket.once("connect_error", reject);
      socket.once("connect", () =>
        socket
          .timeout(3000)
          .emit("event:subscribe", eventId, (error, reply) =>
            error || !reply?.ok
              ? reject(new Error("No spectator subscription"))
              : resolve(),
          ),
      );
    });
    const sold = new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Missing sold event")),
        8000,
      );
      socket.once("seat:sold", (data) => {
        clearTimeout(timer);
        resolve(data.seats);
      });
    });
    await label("Xác nhận thanh toán demo");
    await path("/booking/success/");
    assert(
      (await sold).some(
        (row) => row.seatId === point.id && row.status === "SOLD",
      ),
    );
    await text("Đặt vé demo thành công");
    await label("Xem vé của tôi");
    await path("/my-tickets");
    await label("Xem chi tiết");
    await path("/tickets/");
    const ticketPath = await ev("location.pathname");
    await text(point.id);
    await until(
      () => ev('document.querySelector(".sv-qr")?.naturalWidth>0'),
      "rendered ticket QR",
    );
    const proof = await ev('fetch("/api"+location.pathname).then(r=>r.json())');
    assert(proof.qrToken.startsWith("SV1."));
    await send("Page.reload");
    await text(point.id);
    assert.equal(await ev("location.pathname"), ticketPath);
    assert.equal(
      await ev(
        'fetch("/api"+location.pathname).then(r=>r.json()).then(t=>t.id)',
      ),
      proof.id,
    );
    await setMetrics(390, 844, true);
    await until(
      () => ev('document.querySelector(".sv-qr")?.naturalWidth>0'),
      "mobile ticket QR",
    );
    assert(await ev("document.documentElement.scrollWidth <= innerWidth + 2"));
    await setMetrics(1440, 960, false);
    await ev('fetch("/api/auth/logout",{method:"POST"}).then(r=>r.status)');
    await go("/login");
    await fill("account-email", adminEmail);
    await fill("account-password", adminPassword);
    await label("Vào tài khoản demo");
    await path("/profile");
    await go("/admin");
    await label("Thanh toán và vé demo");
    await path("/admin/payments");
    await text("Giao dịch");
    const paymentId = await ev(
      'fetch("/api/admin/payments").then(r=>r.json()).then(rows=>rows.find(p=>p.orderId===' +
        JSON.stringify(proof.orderId) +
        ')?.id)'
    );
    assert(paymentId);
    await clickExpression(
      '[...document.querySelectorAll("main button")].find(button=>button.textContent.includes(' +
        JSON.stringify(paymentId) +
        '))'
    );
    await text("Vé đã phát hành");
    await text(point.id);
    await label("Check-in");
    await path("/check-in");
    await until(
      () =>
        ev(
          'Boolean(document.querySelector("#checkin-event option[value=midnight-frequencies]"))',
        ),
      "check-in event",
    );
    await ev(
      '(() => { const el=document.querySelector("#checkin-event"); el.value="midnight-frequencies"; el.dispatchEvent(new Event("change",{bubbles:true})); })()',
    );
    await fill("checkin-code", proof.qrToken);
    await label("Xác minh vé");
    await text("Vé hợp lệ");
    await label("Xác nhận check-in");
    await text("Check-in thành công");
    await label("Xác minh vé");
    await text("Vé đã được sử dụng.");
    assert.deepEqual(
      errors.filter(
        (error) =>
          typeof error !== "string" ||
          !/server responded with a status of 401/.test(error),
      ),
      [],
    );
    console.log(
      "PASS homepage, exact 3D picking, first-person, signup and hold, checkout, signed mock/replay, SOLD spectator, QR, mobile ticket, staff check-in",
      point.id,
    );
  } finally {
    socket.disconnect();
  }
}
scenario.startUrl = base + "/";
withChrome(scenario).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

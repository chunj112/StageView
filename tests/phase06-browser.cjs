const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { withChrome, until } = require("./phase03-browser.cjs");

const base = process.env.STAGEVIEW_SITE_URL ?? "http://127.0.0.1:5173";
const eventId = "midnight-frequencies";

async function scenario({ ev, send, errors, clickPoint }) {
  const nonce = randomUUID().slice(0, 12);
  const account = (name) => ({
    name: "StageView QA " + name,
    email: name + "-" + nonce + "@example.test",
    phone: "0900000000",
    password: "StageView synthetic " + randomUUID(),
  });
  const customer = account("browser");
  const competitor = account("competitor");
  let cookie;
  async function api(path, method = "GET", value, key) {
    return fetch(base + "/api" + path, {
      method,
      headers: {
        Origin: base,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(value ? { "Content-Type": "application/json" } : {}),
        ...(key ? { "Idempotency-Key": key } : {}),
      },
      body: value ? JSON.stringify(value) : undefined,
    });
  }

  const byText = (label) =>
    'Array.from(document.querySelectorAll("button,a")).find(e => e.getClientRects().length && !e.disabled && (e.textContent.trim().replace(/\\s+/g," ") === ' +
    JSON.stringify(label) +
    ' || e.getAttribute("aria-label") === ' +
    JSON.stringify(label) +
    "))";
  const query = (selector) =>
    "document.querySelector(" + JSON.stringify(selector) + ")";
  async function clickExpression(expression) {
    await until(() => ev("Boolean(" + expression + ")"), expression);
    const coords = await ev(
      "(() => { const e = " +
        expression +
        '; e.scrollIntoView({block:"nearest"}); const r=e.getBoundingClientRect(); return [r.left+r.width/2,r.top+r.height/2]; })()',
    );
    await clickPoint(...coords);
  }
  const click = (label) => clickExpression(byText(label));
  const selectorClick = (selector) => clickExpression(query(selector));
  const waitText = (label) =>
    until(
      () =>
        ev(
          'document.querySelector("main")?.innerText.includes(' +
            JSON.stringify(label) +
            ")",
        ),
      label,
    );
  const waitPath = (prefix) =>
    until(
      () => ev("location.pathname.startsWith(" + JSON.stringify(prefix) + ")"),
      prefix,
    );
  async function fill(id, text) {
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
    await send("Input.insertText", { text });
  }

  const registration = await api("/auth/register", "POST", competitor);
  assert.equal(registration.status, 201, await registration.clone().text());
  cookie = registration.headers.getSetCookie()[0].split(";")[0];
  const inventory = await api("/events/" + eventId + "/seats");
  assert.equal(inventory.status, 200);
  const available = (await inventory.json()).seats;
  const seat = available.find(
    (row) =>
      row.seatId.startsWith("vip-floor-A-1-") && row.status === "AVAILABLE",
  );
  assert(seat);
  const holdBody = { eventId, eventSeatIds: [seat.eventSeatId] };
  let rivalId;
  try {
    await send("Page.navigate", { url: base + "/register" });
    await waitText("Tài khoản test cục bộ");
    for (const [key, value] of Object.entries(customer))
      await fill("account-" + key, value);
    await clickExpression(
      'document.querySelector("form button[type=submit]:not([disabled])")',
    );
    await waitPath("/profile");
    await send("Page.navigate", {
      url: base + "/events/" + eventId + "/booking",
    });
    await waitText("Toàn cảnh arena");
    await until(
      () =>
        ev('Boolean(document.querySelector(".sv-canvas canvas[data-engine]"))'),
      "WebGL arena",
    );
    await click("Danh sách");
    await click("Bộ lọc");
    await fill("seat-code", seat.seatId);
    await click("Xem 1 ghế phù hợp");
    await selectorClick('[data-list-seat="' + seat.seatId + '"]');
    await waitText(seat.seatId);
    await click("Xem góc nhìn");
    await waitText("Góc nhìn · " + seat.seatId);
    await click("Xác nhận ghế");
    await waitText("1/6 ghế");

    const rival = await api("/holds", "POST", holdBody, randomUUID());
    assert.equal(rival.status, 201, await rival.clone().text());
    rivalId = (await rival.json()).id;
    const challenged = await ev(
      'fetch("/api/holds",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":crypto.randomUUID()},body:JSON.stringify(' +
        JSON.stringify(holdBody) +
        ")}).then(res=>res.status)",
    );
    assert.equal(challenged, 409);
    await until(
      () =>
        ev(
          'Boolean(document.querySelector(".sv-booking-live[role=alert]")) || [...document.querySelectorAll("button")].some(e=>e.disabled && e.textContent.includes("Tiếp tục đặt vé"))',
        ),
      "realtime prevents continuing",
    );
    assert.equal((await api("/holds/" + rivalId, "DELETE")).status, 200);
    rivalId = undefined;

    await click("Tiếp tục đặt vé");
    await waitPath("/checkout/");
    await fill("checkout-name", customer.name);
    await fill("checkout-phone", customer.phone);
    await fill("checkout-email", customer.email);
    await selectorClick("form input[type=checkbox]");
    await click("Tiếp tục thanh toán");
    await waitPath("/payment/");
    await click("Xác nhận thanh toán demo");
    await waitPath("/booking/success/");
    await waitText("Đặt vé demo thành công");
    await click("Xem vé của tôi");
    await waitPath("/my-tickets");
    await click("Xem chi tiết");
    await waitPath("/tickets/");
    await until(
      () => ev('document.querySelector(".sv-qr")?.naturalWidth > 0'),
      "rendered test QR",
    );
    await waitText(seat.seatId);
    assert.deepEqual(
      errors.filter(
        (error) =>
          typeof error !== "string" ||
          !/server responded with a status of (401|409)/.test(error),
      ),
      [],
    );
    console.log(
      "PASS registered Chrome user + independent API user, SQL hold conflict, live recovery, checkout, demo payment and ticket",
      seat.seatId,
    );
  } finally {
    if (rivalId) await api("/holds/" + rivalId, "DELETE");
  }
}

scenario.startUrl = base + "/register";
withChrome(scenario).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

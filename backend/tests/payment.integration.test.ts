import { randomUUID } from "node:crypto";
import request from "supertest";
import { io, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { environment } from "../src/config/environment.js";
import { makeApplication } from "../src/app/index.js";
import { openDatabase, type Database } from "../src/database/sql.js";
import {
  MockPaymentProvider,
  type Notification,
} from "../src/modules/payments/provider.js";

const origin = "http://127.0.0.1:5177";
const key = randomUUID() + randomUUID();
const provider = new MockPaymentProvider(key);
const suffix = randomUUID().slice(0, 12);
const eventId = "payment-qa-" + suffix;
const password = "StageView synthetic " + randomUUID();
const contact = {
  name: "Phase 07 synthetic visitor",
  email: "payment-" + suffix + "@example.test",
  phone: "0900000000",
};
const days = (offset: number) =>
  new Date(Date.now() + offset * 86400000).toISOString();
type Agent = ReturnType<typeof request.agent>;
interface Payment {
  id: string;
  orderId: string;
  amount: number;
}
const metadata = {
  layoutId: "stageview-arena-v1",
  name: "Phase 07 QA",
  description: "Synthetic payment fixture",
  poster: "/posters/midnight.webp",
  genre: "QA",
  artist: "Fictional performer",
  city: "Local",
  date: days(4),
  endAt: days(5),
  salesStartAt: days(-1),
  salesEndAt: days(3),
  status: "OPEN",
};

describe.skipIf(process.env.STAGEVIEW_PAYMENT_INTEGRATION !== "1")(
  "Phase 07 SQL payment and check-in",
  () => {
    let db: Database;
    let system: ReturnType<typeof makeApplication>;
    let owner: Agent, outsider: Agent, admin: Agent, staff: Agent;
    let socket: Socket;
    let seats: string[];
    let used = 0;
    let ready = false;
    const operation = (agent: Agent, path: string, key = randomUUID()) =>
      agent.post(path).set("Origin", origin).set("Idempotency-Key", key);
    async function makePayment(quantity = 1) {
      const ids = seats.slice(used, used + quantity);
      used += quantity;
      const hold = await operation(owner, "/api/holds")
        .send({ eventId, eventSeatIds: ids })
        .expect(201);
      const order = hold.body.id as string;
      await owner
        .patch("/api/orders/" + order + "/contact")
        .set("Origin", origin)
        .send(contact)
        .expect(200);
      const idem = randomUUID();
      const first = await operation(
        owner,
        "/api/orders/" + order + "/payments",
        idem,
      )
        .send({})
        .expect(201);
      const replay = await operation(
        owner,
        "/api/orders/" + order + "/payments",
        idem,
      )
        .send({})
        .expect(201);
      expect(replay.body.id).toBe(first.body.id);
      return { pay: first.body as Payment, order, ids };
    }
    function notice(payment: Payment, overrides: Partial<Notification> = {}) {
      return {
        deliveryId: randomUUID(),
        transactionRef: "wire-" + payment.id,
        paymentId: payment.id,
        orderId: payment.orderId,
        amount: payment.amount,
        currency: "VND",
        result: "SUCCEEDED" as const,
        ...overrides,
      };
    }
    const webhook = (body: Notification, signature = provider.sign(body)) =>
      request(system.server)
        .post("/api/payments/webhooks/mock")
        .set("X-StageView-Signature", signature)
        .send(body);
    const check = (
      agent: Agent,
      action: string,
      event: string,
      credential: string,
    ) =>
      agent
        .post("/api/check-in/" + action)
        .set("Origin", origin)
        .send({ eventId: event, credential });
    async function age(order: string) {
      await db.rows(
        `UPDATE dbo.Orders SET ExpiresAt=DATEADD(second,-2,SYSUTCDATETIME()) WHERE OrderId=@order AND EventId=@eventId;
      UPDATE dbo.EventSeats SET HoldExpiresAt=DATEADD(second,-2,SYSUTCDATETIME()) WHERE HeldByOrderId=@order AND EventId=@eventId;`,
        { order, eventId },
      );
    }
    beforeAll(async () => {
      const env = environment({
        ...process.env,
        STAGEVIEW_SQL_DATABASE: "STAGEVIEW_DB_PHASE07_TEST",
        NODE_ENV: "test",
        STAGEVIEW_ORIGINS: origin,
        PAYMENT_PROVIDER: "mock",
        STAGEVIEW_MOCK_WEBHOOK_KEY: key,
      });
      db = await openDatabase(env);
      system = makeApplication(db, env);
      await new Promise<void>((resolve) =>
        system.server.listen(0, "127.0.0.1", resolve),
      );
      owner = request.agent(system.server);
      outsider = request.agent(system.server);
      admin = request.agent(system.server);
      staff = request.agent(system.server);
      const adminEmail = "admin-" + suffix + "@example.test";
      await system.auth.bootstrap(adminEmail, password);
      await operation(admin, "/api/auth/login")
        .send({ email: adminEmail, password })
        .expect(200);
      await operation(admin, "/api/admin/events")
        .send({
          ...metadata,
          id: eventId,
          prices: { VIP: 3200000, PREMIUM: 1900000, STANDARD: 950000 },
        })
        .expect(201);
      ready = true;
      for (const [i, agent] of [owner, outsider, staff].entries()) {
        const email =
          i === 0 ? contact.email : `participant-${i}-${suffix}@example.test`;
        const identity = await operation(agent, "/api/auth/register")
          .send({ ...contact, email, password })
          .expect(201);
        if (i === 2)
          await db.rows(
            "UPDATE dbo.Users SET Role='CHECKIN_STAFF' WHERE UserId=@id;",
            { id: identity.body.id as string },
          );
      }
      const inventory = await owner
        .get("/api/events/" + eventId + "/seats")
        .expect(200);
      seats = (
        inventory.body.seats as { eventSeatId: string; status: string }[]
      )
        .filter((item) => item.status === "AVAILABLE")
        .map((item) => item.eventSeatId);
      const address = system.server.address();
      if (!address || typeof address === "string")
        throw new Error("Missing test address");
      socket = io("http://127.0.0.1:" + address.port, {
        transports: ["websocket"],
      });
      await new Promise<void>((resolve, reject) => {
        socket.once("connect_error", reject);
        socket.once("connect", () =>
          socket
            .timeout(3000)
            .emit(
              "event:subscribe",
              eventId,
              (error: Error | null, reply: { ok: boolean }) =>
                error || !reply?.ok
                  ? reject(new Error("No realtime subscription"))
                  : resolve(),
            ),
        );
      });
    }, 35000);
    afterAll(async () => {
      try {
        if (ready)
          await admin
            .patch("/api/admin/events/" + eventId)
            .set("Origin", origin)
            .send({ ...metadata, status: "ARCHIVED" })
            .expect(200);
      } finally {
        socket?.disconnect();
        if (system) await system.io.close();
        if (db) await db.close();
      }
    });

    it("verifies signed payment, sells once, issues once, broadcasts and records demo email", async () => {
      const { pay, order, ids } = await makePayment(2);
      expect(pay.amount).toBeGreaterThan(0);
      await outsider.get("/api/payments/" + pay.id).expect(404);
      await outsider.get("/api/orders/" + order + "/payments").expect(404);
      const resumed = await owner
        .get("/api/orders/" + order + "/payments")
        .expect(200);
      expect(resumed.body.payment.id).toBe(pay.id);
      await owner
        .post("/api/orders/" + order + "/payments/demo")
        .set("Origin", origin)
        .send({ result: "SUCCEEDED" })
        .expect(404);
      const sold = new Promise<string[]>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error("No sold update")),
          5000,
        );
        socket.once(
          "seat:sold",
          (data: { seats: { eventSeatId: string }[] }) => {
            clearTimeout(timer);
            resolve(data.seats.map((seat) => seat.eventSeatId));
          },
        );
      });
      const signal = notice(pay);
      const results = await Promise.all([
        webhook(signal).expect(200),
        webhook(signal).expect(200),
      ]);
      expect(results.map(({ body }) => Boolean(body.duplicate)).sort()).toEqual(
        [false, true],
      );
      expect(await sold).toEqual(expect.arrayContaining(ids));
      const receipt = await owner.get("/api/orders/" + order).expect(200);
      expect(receipt.body.status).toBe("PAID");
      const issued = receipt.body.lines.map(
        (item: { ticketId: string }) => item.ticketId,
      );
      expect(new Set(issued).size).toBe(2);
      const again = await owner.get("/api/orders/" + order).expect(200);
      expect(
        again.body.lines.map((item: { ticketId: string }) => item.ticketId),
      ).toEqual(issued);
      const visible = await owner.get("/api/tickets/" + issued[0]).expect(200);
      expect(visible.body.qrToken).toMatch(/^SV1\./);
      await outsider.get("/api/tickets/" + issued[0]).expect(404);
      const history = await admin
        .get("/api/admin/payments/" + pay.id)
        .expect(200);
      expect(history.body.payment.mailStatus).toBe("DEMO_RECORDED");
      expect(history.body.deliveries).toHaveLength(1);
      expect(history.body.tickets).toHaveLength(2);
      await webhook({ ...signal, amount: signal.amount + 1 }).expect(409);
      await check(owner, "commit", eventId, visible.body.qrToken).expect(403);
      await check(staff, "verify", "wrong-event", visible.body.qrToken).expect(
        409,
      );
      await check(
        staff,
        "verify",
        eventId,
        visible.body.qrToken.slice(0, -1),
      ).expect(400);
      await check(staff, "verify", eventId, visible.body.qrToken).expect(200);
      const commits = await Promise.all([
        check(staff, "commit", eventId, visible.body.qrToken),
        check(admin, "commit", eventId, visible.body.code),
      ]);
      expect(commits.map(({ status }) => status).sort()).toEqual([200, 409]);
      await check(admin, "commit", eventId, visible.body.code).expect(409);
      const checked = await owner.get("/api/tickets/" + issued[0]).expect(200);
      expect(checked.body.status).toBe("CHECKED_IN");
      await db.rows(
        "UPDATE dbo.Tickets SET Status='VOID' WHERE TicketId=@id;",
        { id: issued[1] as string },
      );
      const voided = await owner.get("/api/tickets/" + issued[1]).expect(200);
      expect(voided.body.qrToken).toBeNull();
      const refused = await check(
        staff,
        "verify",
        eventId,
        voided.body.code,
      ).expect(409);
      expect(refused.body.error.code).toBe("TICKET_VOID");
      await check(staff, "verify", eventId, "DEMO-" + randomUUID()).expect(404);
    }, 20000);

    it("rejects invalid signatures, references, amounts and order mismatches; tracks processing, timeout, failure and cancellation", async () => {
      const first = await makePayment();
      const unchanged = notice(first.pay);
      await webhook(unchanged, "0".repeat(64)).expect(400);
      expect(
        (
          await webhook(
            notice(first.pay, { amount: first.pay.amount + 1 }),
          ).expect(200)
        ).body.decision,
      ).toBe("WRONG_AMOUNT");
      expect(
        (await webhook(notice(first.pay, { currency: "USD" })).expect(200)).body
          .decision,
      ).toBe("WRONG_AMOUNT");
      expect(
        (
          await webhook(notice(first.pay, { orderId: randomUUID() })).expect(
            200,
          )
        ).body.decision,
      ).toBe("WRONG_ORDER");
      expect(
        (await webhook(notice(first.pay, { result: "PROCESSING" })).expect(200))
          .body.decision,
      ).toBe("PROCESSING");
      const second = await makePayment();
      expect(
        (
          await webhook(
            notice(second.pay, { transactionRef: unchanged.transactionRef }),
          ).expect(200)
        ).body.decision,
      ).toBe("DUPLICATE_REFERENCE");
      await operation(owner, "/api/payments/" + first.pay.id + "/mock")
        .send({ scenario: "PROVIDER_TIMEOUT" })
        .expect(504);
      expect(
        (await owner.get("/api/payments/" + first.pay.id).expect(200)).body
          .status,
      ).toBe("PROCESSING");
      expect(
        (await webhook(notice(first.pay, { result: "TIMED_OUT" })).expect(200))
          .body.decision,
      ).toBe("TIMED_OUT");
      expect(
        (await webhook(notice(second.pay, { result: "FAILED" })).expect(200))
          .body.decision,
      ).toBe("FAILED");
      const third = await makePayment();
      expect(
        (
          await operation(owner, "/api/payments/" + third.pay.id + "/mock")
            .send({ scenario: "CANCELLED" })
            .expect(200)
        ).body.decision,
      ).toBe("CANCELLED");
    }, 20000);

    it("records late success for review during expiration and never reclaims a seat sold to another order", async () => {
      const original = await makePayment();
      await age(original.order);
      expect(
        (await owner.get("/api/payments/" + original.pay.id).expect(200)).body
          .status,
      ).toBe("TIMED_OUT");
      const late = await Promise.all([
        webhook(notice(original.pay)).expect(200),
        system.booking.expire(),
      ]);
      expect(late[0].body.decision).toBe("REVIEW");
      expect(
        (await owner.get("/api/orders/" + original.order).expect(200)).body
          .status,
      ).toBe("PAYMENT_REVIEW");
      const expired = await makePayment();
      await age(expired.order);
      await system.booking.expire();
      const held = await operation(outsider, "/api/holds")
        .send({ eventId, eventSeatIds: expired.ids })
        .expect(201);
      await outsider
        .patch("/api/orders/" + held.body.id + "/contact")
        .set("Origin", origin)
        .send({ ...contact, email: "replacement@example.test" })
        .expect(200);
      const replacement = await operation(
        outsider,
        "/api/orders/" + held.body.id + "/payments",
      )
        .send({})
        .expect(201);
      await webhook(notice(replacement.body as Payment)).expect(200);
      expect(
        (await webhook(notice(expired.pay)).expect(200)).body.decision,
      ).toBe("REVIEW");
      const [counts] = await db.rows<{ count: number }>(
        "SELECT COUNT(*) AS count FROM dbo.Tickets WHERE EventSeatId=@seat;",
        { seat: expired.ids[0] },
      );
      expect(counts.count).toBe(1);
      await system.booking.expire();
      expect(
        (await owner.get("/api/orders/" + expired.order).expect(200)).body
          .status,
      ).toBe("PAYMENT_REVIEW");
    }, 20000);
  },
);

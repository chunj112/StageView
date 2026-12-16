import { randomUUID } from "node:crypto";
import request from "supertest";
import { io, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { environment } from "../src/config/environment.js";
import { makeApplication } from "../src/app/index.js";
import { startExpiration } from "../src/jobs/expiration.js";
import { openDatabase, type Database } from "../src/database/sql.js";

const enabled = process.env.STAGEVIEW_SQL_INTEGRATION === "1";
const origin = "http://127.0.0.1:5173";
const unique = randomUUID().slice(0, 12);
const eventId = "qa-" + unique;
const secret = "StageView synthetic " + randomUUID();
const contact = {
  name: "Synthetic StageView test",
  phone: "0900000000",
  email: `customer-${unique}@example.test`,
};
const key = () => randomUUID();
const nextDay = (days: number) =>
  new Date(Date.now() + days * 86400000).toISOString();

describe.skipIf(!enabled)("real SQL Express booking integration", () => {
  let db: Database;
  let system: ReturnType<typeof makeApplication>;
  let clients: ReturnType<typeof request.agent>[];
  let assigned: string[];
  let socket: Socket;
  let paidId: string;
  let viewerUrl: string;
  let admin: ReturnType<typeof request.agent>;
  let archiveEvent: (() => Promise<void>) | undefined;
  const hold = (user: number, ids: string[], attempt = key()) =>
    clients[user]
      .post("/api/holds")
      .set("Origin", origin)
      .set("Idempotency-Key", attempt)
      .send({ eventId, eventSeatIds: ids });
  const inventory = async () => {
    const response = await request(system.server)
      .get(`/api/events/${eventId}/seats`)
      .expect(200);
    return response.body.seats as Array<{
      eventSeatId: string;
      seatId: string;
      status: string;
      version: number;
    }>;
  };
  const event = (
    name: string,
    match: (seat: {
      eventSeatId: string;
      version: number;
      status: string;
    }) => boolean,
  ) => {
    return new Promise<{ version: number; status: string }>(
      (resolve, reject) => {
        const finish = setTimeout(() => {
          socket.off(name, listener);
          reject(new Error("missing realtime " + name));
        }, 4500);
        function listener(payload: {
          seats: Array<{
            eventSeatId: string;
            version: number;
            status: string;
          }>;
        }) {
          const found = payload.seats.find(match);
          if (found) {
            clearTimeout(finish);
            socket.off(name, listener);
            resolve(found);
          }
        }
        socket.on(name, listener);
      },
    );
  };

  beforeAll(async () => {
    const env = environment({
      ...process.env,
      STAGEVIEW_SQL_DATABASE:
        process.env.STAGEVIEW_REGRESSION_IN_PHASE07 === "1"
          ? "STAGEVIEW_DB_PHASE07_TEST"
          : "STAGEVIEW_DB_PHASE06_TEST",
      NODE_ENV: "test",
      STAGEVIEW_DEMO_PAYMENTS: "yes",
      PAYMENT_PROVIDER: "disabled",
      STAGEVIEW_HOLD_SECONDS: "60",
    });
    db = await openDatabase(env);
    system = makeApplication(db, env);
    await new Promise<void>((resolve) =>
      system.server.listen(0, "127.0.0.1", resolve),
    );
    const address = system.server.address();
    if (!address || typeof address === "string")
      throw new Error("missing port");
    viewerUrl = "http://127.0.0.1:" + address.port;
    const adminEmail = `admin-${unique}@example.test`;
    await system.auth.bootstrap(adminEmail, secret);
    admin = request.agent(system.server);
    await admin
      .post("/api/auth/login")
      .set("Origin", origin)
      .send({ email: adminEmail, password: secret })
      .expect(200);
    const metadata = {
      id: eventId,
      layoutId: "stageview-arena-v1",
      name: "SQL concurrency fixture",
      description: "Synthetic StageView QA",
      poster: "/posters/midnight.webp",
      genre: "QA",
      artist: "Fictional artist",
      city: "Local",
      date: nextDay(5),
      endAt: nextDay(6),
      salesStartAt: nextDay(-1),
      salesEndAt: nextDay(4),
      status: "OPEN",
      prices: { VIP: 3200000, PREMIUM: 1850000, STANDARD: 950000 },
    };
    await admin
      .post("/api/admin/events")
      .set("Origin", origin)
      .send(metadata)
      .expect(201);
    archiveEvent = async () => {
      const { id, prices, ...definition } = metadata;
      await admin
        .patch("/api/admin/events/" + id)
        .set("Origin", origin)
        .send({ ...definition, status: "ARCHIVED" })
        .expect(200);
    };
    clients = [request.agent(system.server), request.agent(system.server)];
    for (const [index, client] of clients.entries()) {
      const result = await client
        .post("/api/auth/register")
        .set("Origin", origin)
        .send({
          ...contact,
          email: `client-${index}-${unique}@example.test`,
          password: secret,
        })
        .expect(201);
      expect(result.body.role).toBe("CUSTOMER");
      expect(String(result.headers["set-cookie"])).toContain("HttpOnly");
    }
    assigned = (await inventory())
      .filter((seat) => seat.seatId.startsWith("vip-floor-A-1-"))
      .slice(0, 12)
      .map((seat) => seat.eventSeatId);
    socket = io(viewerUrl, { forceNew: true, transports: ["websocket"] });
    await new Promise<void>((resolve, reject) => {
      socket.once("connect", () =>
        socket
          .timeout(3000)
          .emit(
            "event:subscribe",
            eventId,
            (error: unknown, reply: { ok: boolean }) =>
              error || !reply?.ok
                ? reject(new Error("room join failed"))
                : resolve(),
          ),
      );
      socket.once("connect_error", reject);
    });
  }, 35000);

  afterAll(async () => {
    try {
      await archiveEvent?.();
    } finally {
      socket?.disconnect();
      if (system) await system.io.close();
      if (db) await db.close();
    }
  });

  it("matches physical inventory, authenticates and restricts private/admin endpoints", async () => {
    const result = await request(system.server)
      .get(`/api/events/${eventId}/layout`)
      .expect(200);
    expect(result.body.layoutVersion).toBe("stageview-arena-v1");
    expect(result.body.seats).toHaveLength(1200);
    expect((await inventory()).length).toBe(1200);
    const identity = await clients[0].get("/api/auth/me").expect(200);
    expect(identity.body.email).toMatch(/\.test$/);
    expect(identity.body.passwordHash).toBeUndefined();
    await clients[1].get("/api/admin/stats").expect(403);
    await clients[0]
      .post("/api/holds")
      .send({ eventId, eventSeatIds: [assigned[0]] })
      .expect(403);
    await request(system.server)
      .post("/api/auth/login")
      .set("Origin", origin)
      .send({
        email: identity.body.email,
        password: "synthetic wrong password",
      })
      .expect(401);
    await clients[0].post("/api/auth/logout").set("Origin", origin).expect(204);
    await clients[0].get("/api/auth/me").expect(401);
    await clients[0]
      .post("/api/auth/login")
      .set("Origin", origin)
      .send({ email: identity.body.email, password: secret })
      .expect(200);
  });

  it("allows exactly one concurrent winner and emits committed revisions", async () => {
    const held = event("seat:held", (seat) => seat.eventSeatId === assigned[0]);
    const attempts = Array.from({ length: 10 }, (_, index) =>
      hold(index % 2, [assigned[0]]),
    );
    const results = await Promise.all(attempts);
    expect(results.map(({ status }) => status).sort()).toEqual([
      201,
      ...Array(9).fill(409),
    ]);
    const winner = results.findIndex((response) => response.status === 201);
    const owner = clients[winner % 2],
      other = clients[(winner + 1) % 2];
    const id = results[winner].body.id;
    expect((await held).status).toBe("HELD");
    await other.get("/api/orders/" + id).expect(404);
    await other
      .delete("/api/holds/" + id)
      .set("Origin", origin)
      .expect(404);
    const released = event(
      "seat:released",
      (seat) => seat.eventSeatId === assigned[0],
    );
    const cancelled = await owner
      .delete("/api/holds/" + id)
      .set("Origin", origin)
      .expect(200);
    expect(cancelled.body.status).toBe("CANCELLED");
    expect((await released).version).toBeGreaterThan((await held).version);
    const repeat = await owner
      .delete("/api/holds/" + id)
      .set("Origin", origin)
      .expect(200);
    expect(repeat.body.status).toBe("CANCELLED");
  }, 20000);

  it("rolls back overlapping multi-seat orders and replays the same idempotent hold", async () => {
    const idem = key();
    const [left, right] = await Promise.all([
      hold(0, [assigned[1], assigned[2]], idem),
      hold(1, [assigned[2], assigned[3]]),
    ]);
    expect([left.status, right.status].sort()).toEqual([201, 409]);
    const actual = (await inventory()).filter((item) =>
      assigned.slice(1, 4).includes(item.eventSeatId),
    );
    expect(actual.filter(({ status }) => status === "HELD")).toHaveLength(2);
    const user = left.status === 201 ? 0 : 1;
    const won = left.status === 201 ? left : right;
    const foreign = assigned[left.status === 201 ? 3 : 1];
    const snapshot = await hold((user + 1) % 2, [foreign, assigned[2]]);
    expect(snapshot.status).toBe(409);
    expect(
      (await inventory()).find((seat) => seat.eventSeatId === foreign)?.status,
    ).toBe("AVAILABLE");
    if (left.status === 201) {
      const replay = await hold(0, [assigned[2], assigned[1]], idem).expect(
        200,
      );
      expect(replay.body.id).toBe(won.body.id);
      await hold(0, [assigned[4]], idem).expect(409);
    }
    await clients[user]
      .delete("/api/holds/" + won.body.id)
      .set("Origin", origin)
      .expect(200);
    const parallel = key();
    const repeated = await Promise.all([
      hold(0, [assigned[4], assigned[5]], parallel),
      hold(0, [assigned[5], assigned[4]], parallel),
    ]);
    expect(repeated.map(({ status }) => status).sort()).toEqual([200, 201]);
    expect(repeated[0].body.id).toBe(repeated[1].body.id);
    await clients[0]
      .delete("/api/holds/" + repeated[0].body.id)
      .set("Origin", origin)
      .expect(200);
  }, 20000);

  it("expires using SQL time, does not free a newer hold, and rejects stale payment", async () => {
    const original = await hold(0, [assigned[6]]).expect(201);
    const id = original.body.id;
    await clients[0]
      .patch(`/api/orders/${id}/contact`)
      .set("Origin", origin)
      .send(contact)
      .expect(200);
    await db.rows(
      `UPDATE dbo.Orders SET ExpiresAt=DATEADD(second,-2,SYSUTCDATETIME()) WHERE OrderId=@id AND EventId=@eventId;
      UPDATE dbo.EventSeats SET HoldExpiresAt=DATEADD(second,-2,SYSUTCDATETIME()) WHERE HeldByOrderId=@id AND EventId=@eventId;`,
      { id, eventId },
    );
    const release = event(
      "seat:released",
      (s) => s.eventSeatId === assigned[6],
    );
    const [payment] = await Promise.all([
      clients[0]
        .post(`/api/orders/${id}/payments/demo`)
        .set("Origin", origin)
        .set("Idempotency-Key", key())
        .send({ result: "SUCCEEDED" }),
      system.booking.expire(),
    ]);
    expect(payment.status).toBe(409);
    expect((await release).status).toBe("AVAILABLE");
    const expired = await clients[0].get("/api/holds/" + id).expect(200);
    expect(expired.body.status).toBe("EXPIRED");
    const newer = await hold(1, [assigned[6]]).expect(201);
    await clients[0]
      .delete("/api/holds/" + id)
      .set("Origin", origin)
      .expect(200);
    expect(
      (await inventory()).find((s) => s.eventSeatId === assigned[6])?.status,
    ).toBe("HELD");
    await clients[1]
      .delete("/api/holds/" + newer.body.id)
      .set("Origin", origin)
      .expect(200);
  }, 20000);

  it("broadcasts a release from the scheduled job without an inventory request", async () => {
    const { body } = await hold(0, [assigned[7]]).expect(201);
    const id = body.id as string;
    await db.rows(
      `UPDATE dbo.Orders SET ExpiresAt=DATEADD(second,-2,SYSUTCDATETIME()) WHERE OrderId=@id AND EventId=@eventId;
      UPDATE dbo.EventSeats SET HoldExpiresAt=DATEADD(second,-2,SYSUTCDATETIME()) WHERE HeldByOrderId=@id AND EventId=@eventId;`,
      { id, eventId },
    );
    const released = event(
      "seat:released",
      (seat) => seat.eventSeatId === assigned[7],
    );
    const stop = startExpiration(system.booking, 250);
    try {
      expect((await released).status).toBe("AVAILABLE");
      const order = await clients[0].get("/api/holds/" + id).expect(200);
      expect(order.body.status).toBe("EXPIRED");
    } finally {
      stop();
    }
  }, 15000);

  it("uses price snapshots and produces one ticket per sold seat across repeated payments", async () => {
    const receipt = await hold(0, [assigned[8], assigned[9]]).expect(201);
    const id = receipt.body.id;
    paidId = id;
    expect(receipt.body.total).toBe(6400000);
    await admin
      .patch(`/api/admin/events/${eventId}/inventory`)
      .set("Origin", origin)
      .send({ category: "VIP", price: 3300000 })
      .expect(200);
    await clients[0]
      .patch(`/api/orders/${id}/contact`)
      .set("Origin", origin)
      .send(contact)
      .expect(200);
    const failed = await clients[0]
      .post(`/api/orders/${id}/payments/demo`)
      .set("Origin", origin)
      .set("Idempotency-Key", key())
      .send({ result: "FAILED" })
      .expect(200);
    expect(failed.body.paymentFailed).toBe(true);
    const paid = event("seat:sold", (seat) => seat.eventSeatId === assigned[8]);
    const send = () =>
      clients[0]
        .post(`/api/orders/${id}/payments/demo`)
        .set("Origin", origin)
        .set("Idempotency-Key", key())
        .send({ result: "SUCCEEDED" });
    const results = await Promise.all([send(), send()]);
    for (const response of results) {
      expect(response.status).toBe(200);
      expect(response.body.status).toBe("PAID");
      expect(response.body.total).toBe(6400000);
      expect(
        new Set(
          response.body.lines.map(
            (line: { ticketId: string }) => line.ticketId,
          ),
        ).size,
      ).toBe(2);
    }
    await paid;
    const ticket = results[0].body.lines[0].ticketId;
    expect(ticket).toMatch(/^[\da-f-]+$/i);
    await clients[0].get("/api/tickets/" + ticket).expect(200);
    await clients[1].get("/api/tickets/" + ticket).expect(404);
    await admin
      .patch(`/api/admin/events/${eventId}/inventory`)
      .set("Origin", origin)
      .send({ eventSeatId: assigned[8], status: "AVAILABLE" })
      .expect(409);
    await clients[0]
      .delete("/api/holds/" + paidId)
      .set("Origin", origin)
      .expect(409);
    await system.booking.expire();
    expect(
      (await inventory())
        .filter((seat) => [assigned[8], assigned[9]].includes(seat.eventSeatId))
        .map(({ status }) => status),
    ).toEqual(["SOLD", "SOLD"]);
  }, 20000);
});

import { createServer } from "node:http";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import type { Environment } from "../config/environment.js";
import type { Database } from "../database/sql.js";
import { HttpError, handleError } from "../middleware/errors.js";
import {
  AuthService,
  loginInput,
  person,
  registerInput,
} from "../modules/auth/auth.js";
import { Catalog } from "../modules/events/catalog.js";
import {
  BookingService,
  eventSeatId,
  holdInput,
  identifier,
  operationKey,
} from "../modules/booking/booking.js";
import {
  Admin,
  createEvent,
  editEvent,
  venueInput,
} from "../modules/admin/admin.js";
import { Tickets, checkInInput } from "../modules/tickets/tickets.js";
import { Payments } from "../modules/payments/payments.js";
import { mockScenario } from "../modules/payments/provider.js";
import { realtime } from "../realtime/realtime.js";
import { openapi } from "./openapi.js";

const uuid = z.guid();
const limited = { error: { code: "RATE_LIMITED" } };
export function makeApplication(db: Database, env: Environment) {
  const app = express();
  app.disable("x-powered-by");
  const server = createServer(app);
  const catalog = new Catalog(db);
  const realtimeApi = realtime(server, env.origins, catalog);
  const auth = new AuthService(db, env.NODE_ENV === "production");
  const booking = new BookingService(
    db,
    env.STAGEVIEW_HOLD_SECONDS,
    realtimeApi.publish,
  );
  const admin = new Admin(db);
  const mockKey =
    env.PAYMENT_PROVIDER === "mock"
      ? env.STAGEVIEW_MOCK_WEBHOOK_KEY
      : undefined;
  const payments = mockKey
    ? new Payments(db, mockKey, realtimeApi.publish)
    : undefined;
  const tickets = new Tickets(db, mockKey);
  const mockWebhookPath = "/payments/webhooks/mock";
  app.use(
    helmet({
      strictTransportSecurity:
        env.NODE_ENV === "production" ? undefined : false,
    }),
  );
  app.use("/api", (request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    const origin = request.get("origin");
    const allowed = Boolean(origin && env.origins.includes(origin));
    if (allowed && origin) {
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Access-Control-Allow-Credentials", "true");
      response.vary("Origin");
    }
    const providerWebhook =
      payments && request.method === "POST" && request.path === mockWebhookPath;
    if (
      !["GET", "HEAD"].includes(request.method) &&
      !allowed &&
      !providerWebhook
    ) {
      next(new HttpError(403, "ORIGIN_REJECTED"));
      return;
    }
    if (request.method === "OPTIONS") {
      response.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type, Idempotency-Key",
      );
      response.setHeader(
        "Access-Control-Allow-Methods",
        "GET,POST,PATCH,DELETE,OPTIONS",
      );
      response.sendStatus(204);
      return;
    }
    next();
  });
  app.use(
    "/api",
    rateLimit({
      windowMs: 60000,
      limit: 400,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: limited,
    }),
  );
  app.use("/api", express.json({ limit: "24kb" }));
  const authLimit = rateLimit({
    windowMs: 900000,
    limit: env.NODE_ENV === "test" ? 80 : 18,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: limited,
  });
  app.get("/api/health", async (_request, response) => {
    await db.rows("SELECT 1 AS connected;");
    response.json({ status: "ok", mode: "local-test" });
  });
  app.get("/api/openapi.json", (_request, response) => response.json(openapi));
  app.get("/api/payment-mode", (_request, response) =>
    response.json({ mode: payments ? "mock" : "disabled" }),
  );
  app.post("/api/auth/register", authLimit, async (request, response) => {
    const user = await auth.register(registerInput.parse(request.body));
    await auth.session(response, user, request);
    response.status(201).json(user);
  });
  app.post("/api/auth/login", authLimit, async (request, response) => {
    const user = await auth.login(loginInput.parse(request.body));
    await auth.session(response, user, request);
    response.json(user);
  });
  app.post("/api/auth/logout", async (request, response) => {
    await auth.logout(request, response);
    response.sendStatus(204);
  });
  app.get("/api/auth/me", async (request, response) => {
    response.json(await auth.require(request));
  });
  app.patch("/api/auth/me", async (request, response) => {
    response.json(
      await auth.update(
        await auth.require(request),
        person.parse(request.body),
      ),
    );
  });
  app.get("/api/events", async (_request, response) => {
    response.json(await catalog.events());
  });
  app.get("/api/events/:eventId", async (request, response) => {
    response.json(
      await catalog.event(identifier.parse(request.params.eventId)),
    );
  });
  app.get("/api/events/:eventId/layout", async (request, response) => {
    response.json(
      await catalog.layout(identifier.parse(request.params.eventId)),
    );
  });
  app.get("/api/events/:eventId/seats", async (request, response) => {
    const id = identifier.parse(request.params.eventId);
    await booking.expire();
    response.json(await catalog.seats(id));
  });
  app.post("/api/holds", async (request, response) => {
    const user = await auth.require(request);
    const key = operationKey.parse(request.get("Idempotency-Key"));
    const data = await booking.hold(
      user.id,
      holdInput.parse(request.body),
      key,
    );
    response.status(data.created ? 201 : 200).json(data.order);
  });
  app.get("/api/orders/me", async (request, response) => {
    response.json(await booking.list((await auth.require(request)).id));
  });
  app.get(
    ["/api/holds/:orderId", "/api/orders/:orderId"],
    async (request, response) => {
      const user = await auth.require(request);
      const id = uuid.parse(request.params.orderId);
      await booking.expire();
      response.json(await booking.order(user.id, id));
    },
  );
  app.delete("/api/holds/:orderId", async (request, response) => {
    response.json(
      await booking.cancel(
        (await auth.require(request)).id,
        uuid.parse(request.params.orderId),
      ),
    );
  });
  app.post("/api/orders/:orderId/cancel", async (request, response) => {
    response.json(
      await booking.cancel(
        (await auth.require(request)).id,
        uuid.parse(request.params.orderId),
      ),
    );
  });
  app.patch("/api/orders/:orderId/contact", async (request, response) => {
    response.json(
      await booking.contact(
        (await auth.require(request)).id,
        uuid.parse(request.params.orderId),
        person.parse(request.body),
      ),
    );
  });
  app.post("/api/orders/:orderId/payments/demo", async (request, response) => {
    if (
      env.NODE_ENV === "production" ||
      payments ||
      env.STAGEVIEW_DEMO_PAYMENTS !== "yes"
    )
      throw new HttpError(404, "NOT_FOUND");
    const user = await auth.require(request);
    const { result } = z
      .object({ result: z.enum(["FAILED", "SUCCEEDED"]) })
      .strict()
      .parse(request.body);
    response.json(
      await booking.payment(
        user.id,
        uuid.parse(request.params.orderId),
        operationKey.parse(request.get("Idempotency-Key")),
        result,
      ),
    );
  });
  if (payments) {
    app.post("/api" + mockWebhookPath, async (request, response) => {
      response.json(
        await payments.receive(
          request.body,
          request.get("X-StageView-Signature"),
        ),
      );
    });
    app.post("/api/orders/:orderId/payments", async (request, response) => {
      const user = await auth.require(request);
      response
        .status(201)
        .json(
          await payments.create(
            user.id,
            uuid.parse(request.params.orderId),
            operationKey.parse(request.get("Idempotency-Key")),
          ),
        );
    });
    app.get("/api/orders/:orderId/payments", async (request, response) => {
      response.json(
        await payments.latest(
          (await auth.require(request)).id,
          uuid.parse(request.params.orderId),
        ),
      );
    });
    app.get("/api/payments/:paymentId", async (request, response) => {
      response.json(
        await payments.get(
          (await auth.require(request)).id,
          uuid.parse(request.params.paymentId),
        ),
      );
    });
    app.post("/api/payments/:paymentId/mock", async (request, response) => {
      const user = await auth.require(request);
      const { scenario } = z
        .object({ scenario: mockScenario })
        .strict()
        .parse(request.body);
      response.json(
        await payments.simulate(
          user.id,
          uuid.parse(request.params.paymentId),
          scenario,
          operationKey.parse(request.get("Idempotency-Key")),
        ),
      );
    });
    app.post(
      ["/api/check-in/verify", "/api/check-in/commit"],
      async (request, response) => {
        const staff = await auth.require(request);
        if (!["ADMIN", "CHECKIN_STAFF"].includes(staff.role))
          throw new HttpError(403, "FORBIDDEN");
        const { eventId, credential } = checkInInput.parse(request.body);
        response.json(
          await tickets.check(
            eventId,
            credential,
            request.path.endsWith("/commit") ? staff.id : undefined,
          ),
        );
      },
    );
  }
  app.get("/api/tickets", async (request, response) => {
    response.json(await tickets.list((await auth.require(request)).id));
  });
  app.get("/api/tickets/:ticketId", async (request, response) => {
    response.json(
      await tickets.get(
        (await auth.require(request)).id,
        uuid.parse(request.params.ticketId),
      ),
    );
  });
  const adminApi = express.Router();
  adminApi.use(async (request, response, next) => {
    response.locals.actor = (await auth.require(request, true)).id;
    next();
  });
  adminApi.get("/events", async (_request, response) => {
    response.json(await catalog.events(true));
  });
  adminApi.post("/events", async (request, response) => {
    await admin.create(response.locals.actor, createEvent.parse(request.body));
    response.status(201).json({ ok: true });
  });
  adminApi.patch("/events/:eventId", async (request, response) => {
    await admin.edit(
      response.locals.actor,
      identifier.parse(request.params.eventId),
      editEvent.parse(request.body),
    );
    response.json({ ok: true });
  });
  adminApi.get("/venues", async (_request, response) => {
    response.json(await admin.venues());
  });
  adminApi.post("/venues", async (request, response) => {
    const { id, ...data } = venueInput
      .extend({ id: identifier })
      .parse(request.body);
    await admin.venue(response.locals.actor, id, "create", data);
    response.status(201).json({ ok: true });
  });
  adminApi.patch("/venues/:venueId", async (request, response) => {
    await admin.venue(
      response.locals.actor,
      identifier.parse(request.params.venueId),
      "edit",
      venueInput.parse(request.body),
    );
    response.json({ ok: true });
  });
  adminApi.get("/layouts", async (_request, response) => {
    response.json(await admin.layouts());
  });
  adminApi.get("/orders", async (_request, response) => {
    await booking.expire();
    response.json(await admin.orders());
  });
  adminApi.get("/stats", async (_request, response) => {
    response.json(await admin.stats());
  });
  if (payments) {
    adminApi.get("/payments", async (_request, response) =>
      response.json(await payments.list()),
    );
    adminApi.get("/payments/:id", async (request, response) =>
      response.json(await payments.inspect(uuid.parse(request.params.id))),
    );
    adminApi.get("/check-in", async (_request, response) =>
      response.json(await tickets.stats()),
    );
  }
  adminApi.patch("/events/:eventId/inventory", async (request, response) => {
    const input = z
      .union([
        z
          .object({ eventSeatId, status: z.enum(["AVAILABLE", "BLOCKED"]) })
          .strict(),
        z
          .object({
            category: z.enum(["VIP", "PREMIUM", "STANDARD"]),
            price: z.number().int().min(0).max(999999999999),
          })
          .strict(),
      ])
      .parse(request.body);
    response.json(
      await booking.changeSeats(
        response.locals.actor,
        identifier.parse(request.params.eventId),
        input,
      ),
    );
  });
  app.use("/api/admin", adminApi);
  app.use("/api", (_request, _response, next) =>
    next(new HttpError(404, "NOT_FOUND")),
  );
  app.use(handleError);
  return { app, server, auth, booking, io: realtimeApi.io };
}

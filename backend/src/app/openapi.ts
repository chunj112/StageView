type Operation = [string, string, string, string?, string?];
const contracts: Operation[] = [
  ["get", "/api/health", "Local SQL health"],
  [
    "get",
    "/api/payment-mode",
    "Inspect enabled payment mode",
    "",
    "PaymentMode",
  ],
  [
    "post",
    "/api/orders/{orderId}/payments",
    "Create local mock request",
    "",
    "PaymentAttempt",
  ],
  [
    "get",
    "/api/orders/{orderId}/payments",
    "Resume latest local payment request",
  ],
  [
    "get",
    "/api/payments/{paymentId}",
    "Read own payment state",
    "",
    "PaymentAttempt",
  ],
  [
    "post",
    "/api/payments/{paymentId}/mock",
    "Run a local mock scenario",
    "MockScenario",
  ],
  [
    "post",
    "/api/payments/webhooks/mock",
    "Validate and apply a signed mock webhook",
    "MockWebhook",
  ],
  ["get", "/api/tickets", "List own tickets", "", "TicketList"],
  [
    "post",
    "/api/check-in/verify",
    "Inspect ticket for a specific event",
    "CheckIn",
    "Ticket",
  ],
  [
    "post",
    "/api/check-in/commit",
    "Check in a ticket atomically",
    "CheckIn",
    "Ticket",
  ],
  ["get", "/api/admin/payments", "List local payment attempts"],
  [
    "get",
    "/api/admin/payments/{paymentId}",
    "Read payment, order and callback history",
  ],
  ["get", "/api/admin/check-in", "Read aggregate check-in statistics"],
  ["post", "/api/auth/register", "Create test account", "Register", "User"],
  ["post", "/api/auth/login", "Create session", "Login", "User"],
  ["post", "/api/auth/logout", "Revoke session"],
  ["get", "/api/auth/me", "Read session", "", "User"],
  ["patch", "/api/auth/me", "Update own profile", "Contact", "User"],
  ["get", "/api/events", "List visible events", "", "Events"],
  ["get", "/api/events/{eventId}", "Read event", "", "Event"],
  ["get", "/api/events/{eventId}/layout", "Read frozen layout", "", "Layout"],
  [
    "get",
    "/api/events/{eventId}/seats",
    "Read versioned inventory",
    "",
    "Inventory",
  ],
  ["post", "/api/holds", "Hold seats and create order", "Hold", "Order"],
  ["get", "/api/holds/{holdId}", "Read own hold", "", "Order"],
  ["delete", "/api/holds/{holdId}", "Cancel own hold", "", "Order"],
  ["get", "/api/orders/me", "List own orders", "", "Orders"],
  ["get", "/api/orders/{orderId}", "Read own order", "", "Order"],
  [
    "patch",
    "/api/orders/{orderId}/contact",
    "Set test contact",
    "Contact",
    "Order",
  ],
  [
    "post",
    "/api/orders/{orderId}/cancel",
    "Cancel own unpaid order",
    "",
    "Order",
  ],
  [
    "post",
    "/api/orders/{orderId}/payments/demo",
    "Simulate payment locally",
    "Payment",
    "Order",
  ],
  ["get", "/api/tickets/{ticketId}", "Read own issued ticket", "", "Ticket"],
  ["get", "/api/admin/stats", "Read paid order totals"],
  ["get", "/api/admin/orders", "List orders without personal fields"],
  ["get", "/api/admin/events", "List events including archived", "", "Events"],
  [
    "post",
    "/api/admin/events",
    "Create event and seed inventory",
    "CreateEvent",
  ],
  [
    "patch",
    "/api/admin/events/{eventId}",
    "Edit or archive event",
    "EditEvent",
  ],
  ["get", "/api/admin/venues", "List venue metadata"],
  ["post", "/api/admin/venues", "Create venue", "CreateVenue"],
  ["patch", "/api/admin/venues/{venueId}", "Edit/archive venue", "Venue"],
  ["get", "/api/admin/layouts", "List layout versions"],
  [
    "patch",
    "/api/admin/events/{eventId}/inventory",
    "Set sale prices or block/unblock",
    "InventoryChange",
  ],
];
const s = { type: "string" },
  n = { type: "integer" },
  d = { ...s, format: "date-time" },
  uid = { ...s, format: "uuid" };
const ref = (key: string) => ({ $ref: `#/components/schemas/${key}` });
const arr = (items: unknown) => ({ type: "array", items });
const obj = (
  properties: Record<string, unknown>,
  required = Object.keys(properties),
) => ({ type: "object", required, properties });
const one = (...values: string[]) => ({ ...s, enum: values });
const contact = {
  name: s,
  email: { ...s, format: "email", description: "Synthetic .test address" },
  phone: s,
};
const category = one("VIP", "PREMIUM", "STANDARD");
const prices = obj({ VIP: n, PREMIUM: n, STANDARD: n });
const seat = obj({
  eventId: s,
  eventSeatId: s,
  seatId: s,
  status: one("AVAILABLE", "HELD", "SOLD", "BLOCKED"),
  price: n,
  version: n,
});
const event = {
  layoutId: s,
  name: s,
  description: s,
  poster: s,
  genre: s,
  artist: s,
  city: s,
  date: d,
  endAt: d,
  salesStartAt: d,
  salesEndAt: d,
  status: one("OPEN", "UPCOMING", "CLOSED", "ARCHIVED"),
};
const venue = {
  name: s,
  address: s,
  description: s,
  archived: { type: "boolean" },
};
const schemas = {
  Contact: obj(contact),
  User: obj({
    ...contact,
    id: uid,
    role: one("CUSTOMER", "ADMIN", "CHECKIN_STAFF"),
  }),
  Register: obj({
    ...contact,
    password: { ...s, minLength: 10, format: "password" },
  }),
  Login: obj({ email: contact.email, password: { ...s, format: "password" } }),
  Hold: obj({
    eventId: s,
    eventSeatIds: { ...arr(s), minItems: 1, maxItems: 6, uniqueItems: true },
  }),
  Order: obj({
    id: uid,
    eventId: s,
    orderCode: s,
    total: n,
    status: one(
      "PENDING_PAYMENT",
      "PAID",
      "EXPIRED",
      "CANCELLED",
      "PAYMENT_REVIEW",
    ),
    expiresAt: d,
    serverNow: d,
    createdAt: d,
    paymentFailed: { type: "boolean" },
    customer: { oneOf: [ref("Contact"), { type: "null" }] },
    event: obj({ name: s, poster: s, date: d, city: s, venue: s }),
    lines: arr(
      obj({
        id: s,
        eventSeatId: s,
        category,
        price: n,
        ticketId: { type: ["string", "null"] },
      }),
    ),
  }),
  Orders: arr(ref("Order")),
  Payment: obj({ result: one("SUCCEEDED", "FAILED") }),
  PaymentMode: obj({ mode: one("mock", "disabled") }),
  PaymentAttempt: obj({ id: s, orderId: uid, amount: n, status: s }),
  MockScenario: obj({
    scenario: one(
      "SUCCEEDED",
      "FAILED",
      "TIMED_OUT",
      "CANCELLED",
      "PROCESSING",
      "DUPLICATE",
      "WRONG_AMOUNT",
      "WRONG_ORDER",
      "PROVIDER_TIMEOUT",
    ),
  }),
  MockWebhook: obj({
    deliveryId: s,
    paymentId: uid,
    orderId: uid,
    transactionRef: s,
    amount: n,
    currency: s,
    result: one("SUCCEEDED", "FAILED", "TIMED_OUT", "CANCELLED", "PROCESSING"),
  }),
  CheckIn: obj({ eventId: s, credential: s }),
  TicketList: arr(ref("Ticket")),
  Ticket: obj({
    id: uid,
    code: s,
    status: s,
    issuedAt: d,
    orderId: uid,
    eventId: s,
    seatId: s,
    category,
  }),
  Event: obj({
    ...event,
    id: s,
    layoutVersion: s,
    storedStatus: event.status,
    status: one("open", "upcoming", "closed"),
    prices,
  }),
  Events: arr(ref("Event")),
  Inventory: obj({
    eventId: s,
    layoutVersion: s,
    serverNow: d,
    seats: arr(seat),
  }),
  Layout: obj({
    layoutId: s,
    layoutVersion: s,
    configuration: { type: "object" },
    modelManifest: { type: "object" },
    seats: arr(
      obj({
        id: s,
        sectionId: s,
        blockId: s,
        row: n,
        number: n,
        position: arr({ type: "number" }),
        rotationY: { type: "number" },
        eyeHeight: { type: "number" },
      }),
    ),
  }),
  CreateEvent: obj({ ...event, id: s, prices }),
  EditEvent: obj(event),
  Venue: obj(venue, ["name", "address", "description"]),
  CreateVenue: obj({ ...venue, id: s }, [
    "id",
    "name",
    "address",
    "description",
  ]),
  InventoryChange: {
    oneOf: [
      obj({ eventSeatId: s, status: one("AVAILABLE", "BLOCKED") }),
      obj({ category, price: n }),
    ],
  },
};
const paths: Record<string, Record<string, unknown>> = {};
const error = {
  description: "Request rejected",
  content: { "application/json": { schema: obj({ error: obj({ code: s }) }) } },
};
for (const [method, path, summary, body, result] of contracts) {
  const isAdmin = path.startsWith("/api/admin/");
  const webhook = path === "/api/payments/webhooks/mock";
  const checkIn = path.startsWith("/api/check-in/");
  const needsSession =
    isAdmin ||
    (!webhook &&
      /\/api\/(holds|orders|tickets|payments\/|check-in\/)/.test(path)) ||
    path === "/api/auth/me";
  const parameters = [...path.matchAll(/\{([^}]+)\}/g)].map(([, name]) => ({
    name,
    in: "path",
    required: true,
    schema: /^(order|hold|ticket)Id$/.test(name) ? uid : s,
  }));
  if (method !== "get" && !webhook)
    parameters.push({
      name: "Origin",
      in: "header",
      required: true,
      schema: s,
    });
  if (
    method === "post" &&
    !webhook &&
    (path === "/api/holds" || path.includes("/payments"))
  )
    parameters.push({
      name: "Idempotency-Key",
      in: "header",
      required: true,
      schema: s,
    });
  if (webhook)
    parameters.push({
      name: "X-StageView-Signature",
      in: "header",
      required: true,
      schema: s,
    });
  const ok = {
    description: "Success",
    ...(result
      ? { content: { "application/json": { schema: ref(result) } } }
      : {}),
  };
  (paths[path] ??= {})[method] = {
    summary,
    parameters,
    ...(needsSession ? { security: [{ session: [] }] } : {}),
    ...(isAdmin ? { "x-required-role": "ADMIN" } : {}),
    ...(checkIn ? { "x-required-role": ["ADMIN", "CHECKIN_STAFF"] } : {}),
    ...(body
      ? {
          requestBody: {
            required: true,
            content: { "application/json": { schema: ref(body) } },
          },
        }
      : {}),
    responses: {
      200: ok,
      201: ok,
      204: { description: "No content" },
      400: error,
      401: error,
      403: error,
      404: error,
      409: error,
      429: error,
      503: error,
      504: error,
    },
  };
}
export const openapi = {
  openapi: "3.1.0",
  info: { title: "StageView Local Booking API", version: "0.7.0" },
  paths,
  components: {
    schemas,
    securitySchemes: {
      session: { type: "apiKey", in: "cookie", name: "stageview_session" },
    },
  },
};

import { createHash, randomUUID } from "node:crypto";
import type { Database } from "../../database/sql.js";
import { HttpError } from "../../middleware/errors.js";
import type { Broadcast } from "../booking/booking.js";
import { inventoryRow, type InventoryRow } from "../events/catalog.js";
import {
  MockPaymentProvider,
  type MockScenario,
  type Notification,
  type PaymentSnapshot,
} from "./provider.js";

interface EmailService {
  record(orderId: string): Promise<void>;
}
class DevelopmentEmailService implements EmailService {
  constructor(private readonly db: Database) {}
  async record(orderId: string) {
    await this.db.rows(
      "UPDATE dbo.DevMailOutbox SET Status='DEMO_RECORDED' WHERE OrderId=@orderId;",
      { orderId },
    );
  }
}

export class Payments {
  private readonly provider: MockPaymentProvider;
  private readonly email: EmailService;
  constructor(
    private readonly db: Database,
    key: string,
    private readonly publish: Broadcast,
  ) {
    this.provider = new MockPaymentProvider(key);
    this.email = new DevelopmentEmailService(db);
  }
  async create(userId: string, orderId: string, requestKey: string) {
    const data = await this.db.procedure("dbo.StartStageViewPayment", {
      UserId: userId,
      OrderId: orderId,
      PaymentId: randomUUID(),
      RequestKey: requestKey,
    });
    const stored = await this.get(userId, data.recordset[0].id as string);
    return stored.status === "PENDING" ? this.provider.create(stored) : stored;
  }
  async get(userId: string, id: string) {
    const [payment] = await this.db.rows<PaymentSnapshot>(
      `SELECT P.PaymentId AS id,P.OrderId AS orderId,P.Amount AS amount,P.TransactionRef AS transactionRef,
        CASE WHEN P.Status IN ('PENDING','PROCESSING') AND (O.Status='EXPIRED' OR O.ExpiresAt<=SYSUTCDATETIME()) THEN 'TIMED_OUT'
          WHEN P.Status IN ('PENDING','PROCESSING') AND O.Status='CANCELLED' THEN 'CANCELLED'
          ELSE P.Status END AS status
        FROM dbo.PaymentAttempts P JOIN dbo.Orders O ON O.OrderId=P.OrderId
        WHERE P.PaymentId=@id AND O.UserId=@userId;`,
      { userId, id },
    );
    if (!payment) throw new HttpError(404, "NOT_FOUND");
    return {
      ...payment,
      amount: Number(payment.amount),
      status: await this.provider.getStatus(payment),
    };
  }
  async latest(userId: string, orderId: string) {
    const [order] = await this.db.rows<{ paymentId: string | null }>(
      "SELECT P.PaymentId AS paymentId FROM dbo.Orders O OUTER APPLY (SELECT TOP (1) PaymentId FROM dbo.PaymentAttempts WHERE OrderId=O.OrderId ORDER BY CreatedAt DESC,PaymentId DESC) P WHERE O.UserId=@userId AND O.OrderId=@orderId;",
      { userId, orderId },
    );
    if (!order) throw new HttpError(404, "NOT_FOUND");
    return {
      payment: order.paymentId ? await this.get(userId, order.paymentId) : null,
    };
  }
  async receive(body: unknown, signature?: string) {
    const received = await this.provider.verifyWebhook(body, signature);
    const result = await this.db.procedure("dbo.ApplyStageViewWebhook", {
      PaymentId: received.paymentId,
      OrderId: received.orderId,
      DeliveryId: received.deliveryId,
      TransactionRef: received.transactionRef,
      Fingerprint: createHash("sha256")
        .update(JSON.stringify(received))
        .digest("hex"),
      Amount: received.amount,
      Currency: received.currency,
      Result: received.result,
    });
    const change = result.recordset[0] as {
      decision: string;
      duplicate: boolean;
    };
    const rows = (
      Array.isArray(result.recordsets) ? result.recordsets[1] : []
    ) as InventoryRow[];
    for (const [status, kind] of [
      ["SOLD", "seat:sold"],
      ["AVAILABLE", "seat:released"],
    ] as const) {
      const matching = rows.filter((row) => row.Status === status);
      if (matching.length) this.publish(kind, matching.map(inventoryRow));
    }
    if (change.decision === "SUCCEEDED") {
      try {
        await this.email.record(received.orderId);
      } catch {
        console.warn(
          "Development mail record queued for retry on delivery replay",
        );
      }
    }
    return change;
  }
  async simulate(
    userId: string,
    id: string,
    scenario: MockScenario,
    deliveryId: string,
  ) {
    const payment = await this.get(userId, id);
    if (scenario === "PROVIDER_TIMEOUT")
      throw new HttpError(504, "PROVIDER_TIMEOUT");
    if (scenario === "CANCELLED") await this.provider.cancel(payment);
    const notification: Notification = {
      deliveryId,
      paymentId: id,
      orderId:
        scenario === "WRONG_ORDER"
          ? "00000000-0000-0000-0000-000000000000"
          : payment.orderId,
      transactionRef: payment.transactionRef ?? "mock-" + id,
      amount: payment.amount + (scenario === "WRONG_AMOUNT" ? 1 : 0),
      currency: "VND",
      result:
        scenario === "WRONG_AMOUNT" ||
        scenario === "WRONG_ORDER" ||
        scenario === "DUPLICATE"
          ? "SUCCEEDED"
          : scenario,
    };
    const signature = this.provider.sign(notification);
    const received = await this.receive(notification, signature);
    const replay =
      scenario === "DUPLICATE"
        ? await this.receive(notification, signature)
        : null;
    return {
      ...received,
      replayed: replay?.duplicate ?? false,
      payment: await this.get(userId, id),
    };
  }
  list() {
    return this.db.rows(
      "SELECT TOP (200) P.PaymentId AS id,P.OrderId AS orderId,P.Amount AS amount,P.Status AS status,P.UpdatedAt AS updatedAt,O.Status AS orderStatus,O.EventId AS eventId FROM dbo.PaymentAttempts P JOIN dbo.Orders O ON O.OrderId=P.OrderId ORDER BY P.UpdatedAt DESC;",
    );
  }
  async inspect(id: string) {
    const [payment] = await this.db.rows<{ orderId: string }>(
      "SELECT P.PaymentId AS id,P.OrderId AS orderId,P.Amount AS amount,P.Status AS status,P.TransactionRef AS reference,O.Status AS orderStatus,O.OrderCode AS orderCode,O.EventId AS eventId,M.Status AS mailStatus FROM dbo.PaymentAttempts P JOIN dbo.Orders O ON O.OrderId=P.OrderId LEFT JOIN dbo.DevMailOutbox M ON M.OrderId=O.OrderId WHERE P.PaymentId=@id;",
      { id },
    );
    if (!payment) throw new HttpError(404, "NOT_FOUND");
    const [deliveries, tickets] = await Promise.all([
      this.db.rows(
        "SELECT DeliveryId AS id,Decision AS decision,ReceivedAt AS receivedAt FROM dbo.PaymentDeliveries WHERE PaymentId=@id ORDER BY ReceivedAt;",
        { id },
      ),
      this.db.rows(
        `SELECT T.TicketId AS id,ES.SeatId AS seatId,T.Status AS status,T.IssuedAt AS issuedAt
          FROM dbo.OrderItems I JOIN dbo.Tickets T ON T.OrderItemId=I.OrderItemId
          JOIN dbo.EventSeats ES ON ES.EventSeatId=I.EventSeatId
          WHERE I.OrderId=@orderId ORDER BY ES.SeatId;`,
        { orderId: payment.orderId },
      ),
    ]);
    return { payment, deliveries, tickets };
  }
}

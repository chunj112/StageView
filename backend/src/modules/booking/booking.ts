import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Database, Params } from "../../database/sql.js";
import { HttpError } from "../../middleware/errors.js";
import { inventoryRow, type InventoryRow } from "../events/catalog.js";
import type { person } from "../auth/auth.js";

export const identifier = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9-]+$/);
export const eventSeatId = z
  .string()
  .min(3)
  .max(160)
  .regex(/^[a-z0-9-]+:[a-zA-Z0-9-]+$/);
export const operationKey = z
  .string()
  .min(12)
  .max(100)
  .regex(/^[a-zA-Z0-9_-]+$/);
export const holdInput = z
  .object({
    eventId: identifier,
    eventSeatIds: z
      .array(eventSeatId)
      .min(1)
      .max(6)
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .strict();

export function fingerprint(eventId: string, ids: string[]) {
  return createHash("sha256")
    .update(JSON.stringify([eventId, [...ids].sort()]))
    .digest("hex");
}
export type Change = ReturnType<typeof inventoryRow>;
export type ChangeKind =
  "seat:held" | "seat:released" | "seat:sold" | "seat:blocked" | "seat:updated";
export type Broadcast = (kind: ChangeKind, changes: Change[]) => void;

const fields = `SELECT O.OrderId AS id,O.EventId AS eventId,O.OrderCode AS orderCode,O.Status AS status,
  E.Name AS eventName,E.Poster AS eventPoster,E.StartAt AS eventDate,E.City AS eventCity,V.Name AS eventVenue,
  O.TotalAmount AS total,O.ExpiresAt AS expiresAt,O.CreatedAt AS createdAt,O.ContactName AS name,
  O.ContactEmail AS email,O.ContactPhone AS phone, SYSUTCDATETIME() AS serverNow,
  CAST(CASE WHEN EXISTS (SELECT 1 FROM dbo.Payments P WHERE P.OrderId=O.OrderId AND P.Status='FAILED') THEN 1 ELSE 0 END AS bit) AS paymentFailed
  FROM dbo.Orders O JOIN dbo.Events E ON E.EventId=O.EventId JOIN dbo.VenueLayouts L ON L.LayoutId=E.LayoutId JOIN dbo.Venues V ON V.VenueId=L.VenueId`;
interface OrderRow {
  id: string;
  eventId: string;
  orderCode: string;
  status: string;
  total: number | string;
  eventName: string;
  eventPoster: string;
  eventDate: Date;
  eventCity: string;
  eventVenue: string;
  expiresAt: Date;
  createdAt: Date;
  serverNow: Date;
  name: string | null;
  email: string | null;
  phone: string | null;
  paymentFailed: boolean;
}
interface LineRow {
  orderId: string;
  id: string;
  eventSeatId: string;
  category: string;
  price: number | string;
  ticketId: string | null;
}

export class BookingService {
  constructor(
    private readonly db: Database,
    private readonly seconds: number,
    private readonly broadcast: Broadcast,
  ) {}
  private publish(kind: ChangeKind, rows: InventoryRow[] = []) {
    if (rows.length) this.broadcast(kind, rows.map(inventoryRow));
  }
  async expire() {
    const result = await this.db.procedure("dbo.ExpireHolds");
    this.publish("seat:released", result.recordset);
  }
  private async enrich(orders: OrderRow[]) {
    if (!orders.length) return [];
    const items = await this.db.rows<LineRow>(
      `SELECT I.OrderId AS orderId,ES.SeatId AS id,I.EventSeatId AS eventSeatId,
      ES.Category AS category,I.UnitPrice AS price,T.TicketId AS ticketId
      FROM dbo.OrderItems I JOIN dbo.EventSeats ES ON ES.EventSeatId=I.EventSeatId
      LEFT JOIN dbo.Tickets T ON T.OrderItemId=I.OrderItemId
      WHERE I.OrderId IN (SELECT TRY_CONVERT(uniqueidentifier,[value]) FROM OPENJSON(@ids)) ORDER BY I.EventSeatId;`,
      { ids: JSON.stringify(orders.map(({ id }) => id)) },
    );
    const grouped = new Map<string, Omit<LineRow, "orderId">[]>();
    for (const { orderId, ...line } of items) {
      const group = grouped.get(orderId) ?? [];
      group.push({ ...line, price: Number(line.price) });
      grouped.set(orderId, group);
    }
    return orders.map(
      ({
        name,
        email,
        phone,
        total,
        eventName,
        eventPoster,
        eventDate,
        eventCity,
        eventVenue,
        ...row
      }) => ({
        ...row,
        total: Number(total),
        lines: grouped.get(row.id) ?? [],
        event: {
          name: eventName,
          poster: eventPoster,
          date: eventDate,
          city: eventCity,
          venue: eventVenue,
        },
        customer: name && email && phone ? { name, email, phone } : null,
      }),
    );
  }
  async order(user: string, id: string) {
    const order = await this.enrich(
      await this.db.rows<OrderRow>(
        fields + " WHERE O.UserId=@user AND O.OrderId=@id;",
        { user, id },
      ),
    );
    if (!order[0]) throw new HttpError(404, "NOT_FOUND");
    return order[0];
  }
  async list(user: string) {
    await this.expire();
    return this.enrich(
      await this.db.rows<OrderRow>(
        fields + " WHERE O.UserId=@user ORDER BY O.CreatedAt DESC;",
        { user },
      ),
    );
  }
  async hold(user: string, input: z.infer<typeof holdInput>, key: string) {
    await this.expire();
    const result = await this.db.procedure("dbo.CreateStageViewHold", {
      UserId: user,
      EventId: input.eventId,
      Ids: JSON.stringify(input.eventSeatIds),
      Key: key,
      Fingerprint: fingerprint(input.eventId, input.eventSeatIds),
      Seconds: this.seconds,
      OrderId: randomUUID(),
    });
    const row = result.recordset[0] as { OrderId: string; Created: boolean };
    this.publish(
      "seat:held",
      Array.isArray(result.recordsets) ? result.recordsets[1] : undefined,
    );
    return { created: row.Created, order: await this.order(user, row.OrderId) };
  }
  async cancel(user: string, id: string) {
    await this.expire();
    const result = await this.db.procedure("dbo.CancelStageViewHold", {
      UserId: user,
      OrderId: id,
    });
    this.publish("seat:released", result.recordset);
    return this.order(user, id);
  }
  async contact(user: string, id: string, contact: z.infer<typeof person>) {
    await this.expire();
    const result = await this.db.rows<{ id: string }>(
      `UPDATE dbo.Orders SET ContactName=@name,ContactEmail=@email,ContactPhone=@phone
      OUTPUT inserted.OrderId AS id WHERE OrderId=@id AND UserId=@user AND Status='PENDING_PAYMENT' AND ExpiresAt>SYSUTCDATETIME();`,
      { ...contact, user, id },
    );
    if (!result.length) {
      await this.order(user, id);
      throw new HttpError(409, "ORDER_STATE");
    }
    return this.order(user, id);
  }
  async payment(
    user: string,
    id: string,
    reference: string,
    result: "SUCCEEDED" | "FAILED",
  ) {
    await this.expire();
    const data = await this.db.procedure("dbo.FinalizeStageViewDemo", {
      UserId: user,
      OrderId: id,
      Reference: reference,
      Result: result,
    });
    this.publish("seat:sold", data.recordset);
    return this.order(user, id);
  }
  async changeSeats(
    actor: string,
    id: string,
    input:
      | { eventSeatId: string; status: "AVAILABLE" | "BLOCKED" }
      | { category: string; price: number },
  ) {
    await this.expire();
    const params: Params =
      "eventSeatId" in input
        ? { EventSeatId: input.eventSeatId, Status: input.status }
        : { Category: input.category, Price: input.price };
    const data = await this.db.procedure("dbo.ChangeStageViewSeats", {
      ActorId: actor,
      EventId: id,
      ...params,
    });
    this.publish(
      "status" in input
        ? input.status === "BLOCKED"
          ? "seat:blocked"
          : "seat:released"
        : "seat:updated",
      data.recordset,
    );
    return { updated: data.recordset.length };
  }
}

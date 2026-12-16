import { createHmac } from "node:crypto";
import { z } from "zod";
import type { Database } from "../../database/sql.js";
import { HttpError } from "../../middleware/errors.js";
import { verifyHexSignature } from "../payments/provider.js";

const lookup = `SELECT T.TicketId AS id,T.TicketCode AS code,T.Status AS status,T.IssuedAt AS issuedAt,T.CheckedInAt AS checkedInAt,
    O.OrderId AS orderId,O.OrderCode AS orderCode,O.EventId AS eventId,E.Name AS eventName,E.StartAt AS eventDate,
    V.Name AS venue,ES.SeatId AS seatId,ES.Category AS category,S.RowNumber AS row,S.SeatNumber AS seatNumber,
    Z.Name AS section,I.UnitPrice AS price
    FROM dbo.Tickets T JOIN dbo.OrderItems I ON I.OrderItemId=T.OrderItemId JOIN dbo.Orders O ON O.OrderId=I.OrderId
    JOIN dbo.EventSeats ES ON ES.EventSeatId=I.EventSeatId JOIN dbo.Seats S ON S.LayoutId=ES.LayoutId AND S.SeatId=ES.SeatId
    JOIN dbo.Sections Z ON Z.SectionId=S.SectionId JOIN dbo.Events E ON E.EventId=I.EventId
    JOIN dbo.VenueLayouts L ON L.LayoutId=E.LayoutId JOIN dbo.Venues V ON V.VenueId=L.VenueId`;
interface TicketRow {
  id: string;
  code: string;
  status: "ISSUED" | "CHECKED_IN" | "VOID";
  eventId: string;
  seatId: string;
  eventName: string;
  eventDate: Date;
  venue: string;
  row: number;
  seatNumber: number;
  section: string;
  price: number;
}
const input = z.string().trim().min(1).max(150);
export const checkInInput = z
  .object({ eventId: z.string().regex(/^[a-z0-9-]{1,64}$/), credential: input })
  .strict();

export class Tickets {
  constructor(
    private readonly db: Database,
    private readonly key?: string,
  ) {}
  private signature(id: string) {
    if (!this.key) throw new HttpError(404, "NOT_FOUND");
    return createHmac("sha256", this.key)
      .update("stageview:ticket:v1:" + id)
      .digest("hex");
  }
  async get(user: string, id: string) {
    const [ticket] = await this.db.rows<TicketRow>(
      lookup + " WHERE O.UserId=@user AND T.TicketId=@id;",
      { user, id },
    );
    if (!ticket) throw new HttpError(404, "NOT_FOUND");
    return {
      ...ticket,
      qrToken:
        this.key && ticket.status !== "VOID"
          ? `SV1.${ticket.id.toLowerCase()}.${this.signature(ticket.id.toLowerCase())}`
          : null,
    };
  }
  list(user: string) {
    return this.db.rows<TicketRow>(
      lookup + " WHERE O.UserId=@user ORDER BY E.StartAt,T.TicketCode;",
      { user },
    );
  }
  private credential(value: string) {
    if (/^DEMO-[a-f0-9-]{36}$/i.test(value))
      return { Code: value, TicketId: null };
    const [version, id, signature, ...extra] = value.split(".");
    if (version !== "SV1" || !z.guid().safeParse(id).success || extra.length)
      throw new HttpError(400, "INVALID_TICKET");
    try {
      verifyHexSignature(this.signature(id), signature);
    } catch {
      throw new HttpError(400, "INVALID_TICKET");
    }
    return { Code: null, TicketId: id };
  }
  async check(eventId: string, credential: string, actor?: string) {
    const { Code, TicketId } = this.credential(credential);
    if (actor)
      await this.db.procedure("dbo.CheckInStageViewTicket", {
        ActorId: actor,
        EventId: eventId,
        TicketId,
        Code,
      });
    const [ticket] = await this.db.rows<TicketRow>(
      lookup + " WHERE T.TicketId=@id OR T.TicketCode=@code;",
      { id: TicketId, code: Code },
    );
    if (!ticket) throw new HttpError(404, "NOT_FOUND");
    if (ticket.eventId !== eventId) throw new HttpError(409, "WRONG_EVENT");
    if (ticket.status === "VOID") throw new HttpError(409, "TICKET_VOID");
    return ticket;
  }
  stats() {
    return this.db.rows(
      "SELECT I.EventId AS eventId, COUNT(*) AS tickets,COUNT(CASE WHEN T.Status='CHECKED_IN' THEN 1 END) AS checkedIn,COUNT(CASE WHEN T.Status='VOID' THEN 1 END) AS voided FROM dbo.Tickets T JOIN dbo.OrderItems I ON I.OrderItemId=T.OrderItemId GROUP BY I.EventId ORDER BY I.EventId;",
    );
  }
}

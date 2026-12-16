import { z } from "zod";
import type { Database } from "../../database/sql.js";
import { identifier } from "../booking/booking.js";

const text = (max: number) => z.string().trim().min(1).max(max);
const date = z.iso.datetime({ offset: true });
export const prices = z
  .object({
    VIP: z.number().int().min(0).max(999999999999),
    PREMIUM: z.number().int().min(0).max(999999999999),
    STANDARD: z.number().int().min(0).max(999999999999),
  })
  .strict();
const fields = z.object({
  layoutId: identifier,
  name: text(160),
  description: text(1400),
  poster: z
    .string()
    .max(160)
    .regex(/^\/posters\/[a-z0-9-]+\.webp$/),
  genre: text(100),
  artist: text(120),
  city: text(120),
  date,
  endAt: date,
  salesStartAt: date,
  salesEndAt: date,
  status: z.enum(["OPEN", "UPCOMING", "CLOSED", "ARCHIVED"]),
});
function validTimes(event: {
  date: string;
  endAt: string;
  salesStartAt: string;
  salesEndAt: string;
}) {
  return (
    Date.parse(event.date) < Date.parse(event.endAt) &&
    Date.parse(event.salesStartAt) < Date.parse(event.salesEndAt) &&
    Date.parse(event.salesEndAt) <= Date.parse(event.date)
  );
}
export const createEvent = fields
  .extend({ id: identifier, prices })
  .strict()
  .refine(validTimes);
export const editEvent = fields.strict().refine(validTimes);
export const venueInput = z
  .object({
    name: text(160),
    address: text(240),
    description: text(1000),
    archived: z.boolean().default(false),
  })
  .strict();
function eventParams(event: z.infer<typeof editEvent>) {
  return {
    ...event,
    date: new Date(event.date),
    endAt: new Date(event.endAt),
    salesStartAt: new Date(event.salesStartAt),
    salesEndAt: new Date(event.salesEndAt),
  };
}
const tx =
  "SET XACT_ABORT ON; BEGIN TRANSACTION; EXEC dbo.StageViewBookingLock;";
export class Admin {
  constructor(private readonly db: Database) {}
  async layouts() {
    return this.db.rows(
      "SELECT LayoutId AS id,VenueId AS venueId,Version AS version,Status AS status FROM dbo.VenueLayouts ORDER BY LayoutId;",
    );
  }
  async venues() {
    return this.db.rows(
      "SELECT VenueId AS id,Name AS name,Address AS address,Description AS description,Archived AS archived FROM dbo.Venues ORDER BY VenueId;",
    );
  }
  async venue(
    actor: string,
    id: string,
    mode: "create" | "edit",
    data: z.infer<typeof venueInput>,
  ) {
    const query =
      mode === "create"
        ? "IF EXISTS (SELECT 1 FROM dbo.Venues WHERE VenueId=@id) THROW 51016,'ORDER_STATE',1; INSERT dbo.Venues(VenueId,Name,Address,Description,Archived) VALUES(@id,@name,@address,@description,@archived);"
        : "UPDATE dbo.Venues SET Name=@name,Address=@address,Description=@description,Archived=@archived WHERE VenueId=@id; IF @@ROWCOUNT=0 THROW 51015,'NOT_FOUND',1;";
    await this.db.rows(
      tx +
        query +
        " INSERT dbo.AdminAudit(ActorId,Action,ResourceId) VALUES(@actor,'venue.write',@id); COMMIT;",
      { id, actor, ...data },
    );
  }
  async create(actor: string, input: z.infer<typeof createEvent>) {
    const { id, prices: fee, ...event } = input;
    await this.db.rows(
      tx +
        `
      IF NOT EXISTS (SELECT 1 FROM dbo.VenueLayouts L JOIN dbo.Venues V ON V.VenueId=L.VenueId WHERE L.LayoutId=@layoutId AND L.Status='ACTIVE' AND V.Archived=0) THROW 51015,'NOT_FOUND',1;
      IF EXISTS (SELECT 1 FROM dbo.Events WHERE EventId=@id) THROW 51016,'ORDER_STATE',1;
      INSERT dbo.Events(EventId,LayoutId,Name,Description,Poster,Genre,Artist,City,StartAt,EndAt,SalesStartAt,SalesEndAt,Status)
        VALUES (@id,@layoutId,@name,@description,@poster,@genre,@artist,@city,@date,@endAt,@salesStartAt,@salesEndAt,@status);
      INSERT dbo.EventSeats(EventSeatId,EventId,LayoutId,SeatId,Category,Price,Status)
        SELECT CONCAT(CONVERT(varchar(64),@id) COLLATE Latin1_General_100_BIN2,':',S.SeatId),@id,@layoutId,S.SeatId,T.Category,
         CASE T.Category WHEN 'VIP' THEN @vip WHEN 'PREMIUM' THEN @premium ELSE @standard END,'AVAILABLE'
        FROM dbo.Seats S JOIN dbo.Sections T ON T.SectionId=S.SectionId WHERE S.LayoutId=@layoutId;
      INSERT dbo.AdminAudit(ActorId,Action,ResourceId) VALUES(@actor,'event.create',@id); COMMIT;`,
      {
        id,
        actor,
        ...eventParams(event),
        vip: fee.VIP,
        premium: fee.PREMIUM,
        standard: fee.STANDARD,
      },
    );
  }
  async edit(actor: string, id: string, event: z.infer<typeof editEvent>) {
    await this.db.rows(
      tx +
        `
      IF NOT EXISTS (SELECT 1 FROM dbo.Events WHERE EventId=@id) THROW 51015,'NOT_FOUND',1;
      IF NOT EXISTS (SELECT 1 FROM dbo.Events WHERE EventId=@id AND LayoutId=@layoutId) THROW 51016,'ORDER_STATE',1;
      UPDATE dbo.Events SET Name=@name,Description=@description,Poster=@poster,Genre=@genre,Artist=@artist,City=@city,StartAt=@date,
        EndAt=@endAt,SalesStartAt=@salesStartAt,SalesEndAt=@salesEndAt,Status=@status WHERE EventId=@id;
      INSERT dbo.AdminAudit(ActorId,Action,ResourceId) VALUES(@actor,'event.update',@id); COMMIT;`,
      { id, actor, ...eventParams(event) },
    );
  }
  async orders() {
    return this.db
      .rows(`SELECT O.OrderId AS id,EventId AS eventId,OrderCode AS orderCode,Status AS status,TotalAmount AS total,SeatCount AS seatCount,CreatedAt AS createdAt
      FROM dbo.Orders O ORDER BY CreatedAt DESC;`);
  }
  async stats() {
    const [row] = await this.db.rows<{
      orders: number;
      paid: number;
      revenue: number | string;
      tickets: number;
    }>(`SELECT COUNT(*) AS orders,
      COALESCE(SUM(CASE WHEN Status='PAID' THEN 1 ELSE 0 END),0) AS paid,
      SUM(CASE WHEN Status='PAID' THEN TotalAmount ELSE 0 END) AS revenue,
      (SELECT COUNT(*) FROM dbo.Tickets WHERE Status IN ('ISSUED','CHECKED_IN')) AS tickets FROM dbo.Orders;`);
    return { ...row, revenue: Number(row.revenue) };
  }
}

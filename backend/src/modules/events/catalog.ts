import type { Database } from "../../database/sql.js";
import { HttpError } from "../../middleware/errors.js";

export const catalogSelect = `SELECT E.EventId AS id,E.LayoutId AS layoutId,L.Version AS layoutVersion,
 E.Name AS name,E.Description AS description,E.Poster AS poster,E.Genre AS genre,E.Artist AS artist,E.City AS city,
 V.Name AS venue,E.StartAt AS date,E.EndAt AS endAt,E.SalesStartAt AS salesStartAt,E.SalesEndAt AS salesEndAt,
 E.Status AS storedStatus,
 CASE WHEN E.Status='OPEN' AND E.SalesStartAt<=SYSUTCDATETIME() AND E.SalesEndAt>SYSUTCDATETIME() THEN 'open'
      WHEN E.Status='UPCOMING' OR (E.Status='OPEN' AND E.SalesStartAt>SYSUTCDATETIME()) THEN 'upcoming' ELSE 'closed' END AS status,
 P.vip,P.premium,P.standard
 FROM dbo.Events E JOIN dbo.VenueLayouts L ON L.LayoutId=E.LayoutId JOIN dbo.Venues V ON V.VenueId=L.VenueId
 OUTER APPLY (SELECT MIN(CASE WHEN Category='VIP' THEN Price END) AS vip,
 MIN(CASE WHEN Category='PREMIUM' THEN Price END) AS premium,MIN(CASE WHEN Category='STANDARD' THEN Price END) AS standard
 FROM dbo.EventSeats WHERE EventId=E.EventId) P`;
interface EventRow {
  id: string;
  layoutId: string;
  layoutVersion: string;
  name: string;
  description: string;
  poster: string;
  genre: string;
  artist: string;
  city: string;
  venue: string;
  date: Date;
  endAt: Date;
  salesStartAt: Date;
  salesEndAt: Date;
  storedStatus: string;
  status: string;
  vip: number | string;
  premium: number | string;
  standard: number | string;
}
function present({ vip, premium, standard, ...event }: EventRow) {
  return {
    ...event,
    prices: {
      VIP: Number(vip),
      PREMIUM: Number(premium),
      STANDARD: Number(standard),
    },
  };
}
export interface InventoryRow {
  EventId: string;
  EventSeatId: string;
  SeatId: string;
  Status: "AVAILABLE" | "HELD" | "SOLD" | "BLOCKED";
  Price: number | string;
  Version: number | string;
}
export function inventoryRow(row: InventoryRow) {
  return {
    eventId: row.EventId,
    eventSeatId: row.EventSeatId,
    seatId: row.SeatId,
    status: row.Status,
    price: Number(row.Price),
    version: Number(row.Version),
  };
}
export class Catalog {
  constructor(private readonly db: Database) {}
  async events(admin = false) {
    return (
      await this.db.rows<EventRow>(
        catalogSelect +
          (admin ? "" : " WHERE E.Status<>'ARCHIVED'") +
          " ORDER BY E.StartAt,E.EventId;",
      )
    ).map(present);
  }
  async event(id: string) {
    const [row] = await this.db.rows<EventRow>(
      catalogSelect + " WHERE E.EventId=@id AND E.Status<>'ARCHIVED';",
      { id },
    );
    if (!row) throw new HttpError(404, "NOT_FOUND");
    return present(row);
  }
  async layout(eventId: string) {
    const { layoutId, layoutVersion } = await this.event(eventId);
    const [meta] = await this.db.rows<{
      configuration: string;
      manifest: string;
    }>(
      "SELECT LayoutConfiguration AS configuration,ModelManifest AS manifest FROM dbo.VenueLayouts WHERE LayoutId=@layoutId;",
      { layoutId },
    );
    const seats = await this.db.rows<{
      id: string;
      sectionId: string;
      blockId: string;
      row: number;
      number: number;
      x: number;
      y: number;
      z: number;
      rotationY: number;
      eyeHeight: number;
    }>(
      `SELECT S.SeatId AS id,T.SectionCode AS sectionId,S.BlockCode AS blockId,S.RowNumber AS row,S.SeatNumber AS number,
      S.PositionX AS x,S.PositionY AS y,S.PositionZ AS z,S.RotationY AS rotationY,S.EyeHeight AS eyeHeight
      FROM dbo.Seats S JOIN dbo.Sections T ON T.SectionId=S.SectionId WHERE S.LayoutId=@layoutId ORDER BY S.SeatId;`,
      { layoutId },
    );
    return {
      layoutId,
      layoutVersion,
      configuration: JSON.parse(meta.configuration) as unknown,
      modelManifest: JSON.parse(meta.manifest) as unknown,
      seats: seats.map(({ x, y, z, rotationY, eyeHeight, ...seat }) => ({
        ...seat,
        row: Number(seat.row),
        number: Number(seat.number),
        position: [Number(x), Number(y), Number(z)],
        rotationY: Number(rotationY),
        eyeHeight: Number(eyeHeight),
      })),
    };
  }
  async seats(eventId: string) {
    const { layoutVersion } = await this.event(eventId);
    const [clock] = await this.db.rows<{ now: Date }>(
      "SELECT SYSUTCDATETIME() AS now;",
    );
    const data = await this.db.rows<InventoryRow>(
      "SELECT EventId,EventSeatId,SeatId,Status,Price,Version FROM dbo.EventSeats WHERE EventId=@eventId ORDER BY SeatId;",
      { eventId },
    );
    return {
      eventId,
      layoutVersion,
      serverNow: clock.now,
      seats: data.map(inventoryRow),
    };
  }
}

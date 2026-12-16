import { writeFile } from "node:fs/promises";
import { venueConfig } from "../../frontend/src/config/venueConfig.ts";
import { venueLayout } from "../../frontend/src/features/venue3d/seating/venueLayout.ts";
import { demoInventory } from "../../frontend/src/features/venue3d/seating/demoInventory.ts";
import { concerts } from "../../frontend/src/features/booking/demoEvents.ts";

const sql = (value: unknown) =>
  "N'" + JSON.stringify(value).replaceAll("'", "''") + "'";
const guard = `-- Generated from the checked-in Phase 05 arena and event catalog.
IF DB_NAME() NOT IN (N'STAGEVIEW_DB', N'STAGEVIEW_DB_PHASE06_TEST', N'STAGEVIEW_DB_PHASE07_TEST')
  THROW 51000, 'Select a dedicated StageView database first.', 1;
SET NOCOUNT ON; SET XACT_ABORT ON;
BEGIN TRANSACTION;`;
const physical = venueLayout.sections.flatMap((section) =>
  section.seats.map((seat) => ({
    id: seat.id,
    sectionId: seat.sectionId,
    block: seat.blockId,
    row: seat.row,
    number: seat.number,
    x: seat.position[0],
    y: seat.position[1],
    z: seat.position[2],
    yaw: seat.rotationY,
    eye: seat.eyeHeight,
    status:
      demoInventory.get(seat.id)?.status === "HELD"
        ? "AVAILABLE"
        : demoInventory.get(seat.id)?.status,
  })),
);
const sections = venueLayout.sections.map(({ id, name, seats }) => ({
  id,
  name,
  category: seats[0].category,
}));
const model = {
  source: "StageView procedural",
  equipment: "models/equipment/line-array.glb",
};
const venue = `${guard}
IF NOT EXISTS (SELECT 1 FROM dbo.Venues WHERE VenueId='stageview-arena')
  INSERT dbo.Venues(VenueId,Name,Address,Description) VALUES ('stageview-arena',N'StageView Arena',N'Địa điểm mô phỏng',N'Arena mô phỏng 1.200 ghế');
IF NOT EXISTS (SELECT 1 FROM dbo.VenueLayouts WHERE LayoutId='stageview-arena-v1')
  INSERT dbo.VenueLayouts(LayoutId,VenueId,Version,LayoutConfiguration,ModelManifest)
  VALUES ('stageview-arena-v1','stageview-arena','stageview-arena-v1',${sql(venueConfig)},${sql(model)});
INSERT dbo.Sections(SectionId,LayoutId,SectionCode,Name,Category)
SELECT concat('stageview-arena-v1:',J.id),'stageview-arena-v1',J.id,J.name,J.category
FROM OPENJSON(${sql(sections)}) WITH (id varchar(64), name nvarchar(100), category varchar(12)) J
WHERE NOT EXISTS (SELECT 1 FROM dbo.Sections S WHERE S.LayoutId='stageview-arena-v1' AND S.SectionCode=J.id);
INSERT dbo.Seats(SeatId,LayoutId,SectionId,BlockCode,RowNumber,SeatNumber,PositionX,PositionY,PositionZ,RotationY,EyeHeight)
SELECT J.id,'stageview-arena-v1',concat('stageview-arena-v1:',J.sectionId),J.block,J.[row],J.number,J.x,J.y,J.z,J.yaw,J.eye
FROM OPENJSON(${sql(physical)}) WITH (id varchar(90),sectionId varchar(64),block varchar(85),[row] int,number int,x decimal(16,12),y decimal(16,12),z decimal(16,12),yaw decimal(16,12),eye decimal(6,3)) J
WHERE NOT EXISTS (SELECT 1 FROM dbo.Seats S WHERE S.SeatId=J.id COLLATE Latin1_General_100_BIN2);
COMMIT;
`;
const events = concerts.map((event) => ({
  ...event,
  start: new Date(event.date).toISOString(),
  poster: new URL(event.poster, "http://localhost").pathname,
}));
const heldSeed = physical
  .filter(({ status }) => status && status !== "AVAILABLE")
  .map(({ id, status }) => ({ id, status }));
const event = `${guard}
DECLARE @data nvarchar(max)=${sql(events)};
INSERT dbo.Events(EventId,LayoutId,Name,Description,Poster,Genre,Artist,City,StartAt,EndAt,SalesStartAt,SalesEndAt,Status)
SELECT J.id,'stageview-arena-v1',J.name,J.description,J.poster,J.genre,J.artist,J.city,J.start,DATEADD(hour,3,J.start),
  CASE WHEN J.status='open' THEN DATEADD(day,-365,J.start) ELSE DATEADD(day,-14,J.start) END,J.start,
  CASE WHEN J.status='open' THEN 'OPEN' ELSE 'UPCOMING' END
FROM OPENJSON(@data) WITH (id varchar(64),name nvarchar(160),description nvarchar(1400),poster varchar(160),genre nvarchar(100),artist nvarchar(120),city nvarchar(120),start datetime2(3),status varchar(12)) J
WHERE NOT EXISTS (SELECT 1 FROM dbo.Events E WHERE E.EventId=J.id);
DECLARE @statuses nvarchar(max)=${sql(heldSeed)};
INSERT dbo.EventSeats(EventSeatId,EventId,LayoutId,SeatId,Category,Price,Status)
SELECT concat(E.EventId COLLATE Latin1_General_100_BIN2,':',S.SeatId),E.EventId,S.LayoutId,S.SeatId,T.Category,
CONVERT(decimal(12,0),JSON_VALUE(J.prices,concat('$.',T.Category))),COALESCE(exceptions.status,'AVAILABLE')
FROM OPENJSON(@data) WITH (id varchar(64),prices nvarchar(max) AS JSON) J
JOIN dbo.Events E ON E.EventId=J.id JOIN dbo.Seats S ON S.LayoutId=E.LayoutId JOIN dbo.Sections T ON T.SectionId=S.SectionId
LEFT JOIN OPENJSON(@statuses) WITH (id varchar(90),status varchar(12)) exceptions ON exceptions.id COLLATE Latin1_General_100_BIN2=S.SeatId
WHERE NOT EXISTS (SELECT 1 FROM dbo.EventSeats existing WHERE existing.EventId=E.EventId AND existing.SeatId=S.SeatId);
COMMIT;
`;
await Promise.all([
  writeFile(
    new URL("../../database/03_seed_demo_venue.sql", import.meta.url),
    venue,
  ),
  writeFile(
    new URL("../../database/04_seed_demo_event.sql", import.meta.url),
    event,
  ),
]);
console.info(
  "Generated venue and event seeds with " +
    physical.length +
    " physical seats.",
);

SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET ANSI_PADDING ON; SET ANSI_WARNINGS ON; SET ARITHABORT ON; SET CONCAT_NULL_YIELDS_NULL ON; SET NUMERIC_ROUNDABORT OFF;
IF DB_NAME() NOT IN (N'STAGEVIEW_DB', N'STAGEVIEW_DB_PHASE06_TEST', N'STAGEVIEW_DB_PHASE07_TEST')
    THROW 51000, 'Select a dedicated StageView database first.', 1;
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF OBJECT_ID('dbo.Users') IS NULL
BEGIN
CREATE TABLE dbo.Users (
  UserId uniqueidentifier NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
  FullName nvarchar(100) NOT NULL,
  Email nvarchar(254) NOT NULL UNIQUE,
  Phone nvarchar(24) NOT NULL DEFAULT '',
  PasswordHash varchar(128) NOT NULL,
  Role varchar(20) NOT NULL DEFAULT 'CUSTOMER' CHECK (Role IN ('CUSTOMER','ADMIN','CHECKIN_STAFF')),
  Status varchar(12) NOT NULL DEFAULT 'ACTIVE' CHECK (Status IN ('ACTIVE','DISABLED')),
  CreatedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME()
);
CREATE TABLE dbo.Sessions (
  TokenHash char(64) NOT NULL PRIMARY KEY,
  UserId uniqueidentifier NOT NULL REFERENCES dbo.Users(UserId),
  ExpiresAt datetime2(3) NOT NULL
);
CREATE INDEX IX_Sessions_ExpiresAt ON dbo.Sessions(ExpiresAt);
CREATE TABLE dbo.Venues (
  VenueId varchar(64) NOT NULL PRIMARY KEY,
  Name nvarchar(160) NOT NULL,
  Address nvarchar(240) NOT NULL,
  Description nvarchar(1000) NOT NULL,
  Archived bit NOT NULL DEFAULT 0
);
CREATE TABLE dbo.VenueLayouts (
  LayoutId varchar(64) NOT NULL PRIMARY KEY,
  VenueId varchar(64) NOT NULL REFERENCES dbo.Venues(VenueId),
  Version varchar(80) NOT NULL,
  LayoutConfiguration nvarchar(max) NOT NULL CHECK (ISJSON(LayoutConfiguration) = 1),
  ModelManifest nvarchar(max) NOT NULL CHECK (ISJSON(ModelManifest) = 1),
  Status varchar(12) NOT NULL DEFAULT 'ACTIVE' CHECK (Status IN ('ACTIVE','ARCHIVED')),
  UNIQUE (VenueId, Version)
);
CREATE TABLE dbo.Sections (
  SectionId varchar(120) NOT NULL PRIMARY KEY,
  LayoutId varchar(64) NOT NULL REFERENCES dbo.VenueLayouts(LayoutId),
  SectionCode varchar(64) NOT NULL,
  Name nvarchar(100) NOT NULL,
  Category varchar(12) NOT NULL CHECK (Category IN ('VIP','PREMIUM','STANDARD')),
  UNIQUE (LayoutId, SectionCode),
  UNIQUE (LayoutId, SectionId)
);
CREATE TABLE dbo.Seats (
  SeatId varchar(90) COLLATE Latin1_General_100_BIN2 NOT NULL PRIMARY KEY,
  LayoutId varchar(64) NOT NULL,
  SectionId varchar(120) NOT NULL,
  BlockCode varchar(85) NOT NULL,
  RowNumber int NOT NULL CHECK (RowNumber > 0),
  SeatNumber int NOT NULL CHECK (SeatNumber > 0),
  PositionX decimal(16,12) NOT NULL,
  PositionY decimal(16,12) NOT NULL,
  PositionZ decimal(16,12) NOT NULL,
  RotationY decimal(16,12) NOT NULL,
  EyeHeight decimal(6,3) NOT NULL CHECK (EyeHeight > 0),
  UNIQUE (LayoutId, SeatId),
  UNIQUE (SectionId, BlockCode, RowNumber, SeatNumber),
  FOREIGN KEY (LayoutId, SectionId) REFERENCES dbo.Sections(LayoutId, SectionId)
);
CREATE TABLE dbo.Events (
  EventId varchar(64) NOT NULL PRIMARY KEY,
  LayoutId varchar(64) NOT NULL REFERENCES dbo.VenueLayouts(LayoutId),
  Name nvarchar(160) NOT NULL,
  Description nvarchar(1400) NOT NULL,
  Poster varchar(160) NOT NULL,
  Genre nvarchar(100) NOT NULL,
  Artist nvarchar(120) NOT NULL,
  City nvarchar(120) NOT NULL,
  StartAt datetime2(3) NOT NULL,
  EndAt datetime2(3) NOT NULL,
  SalesStartAt datetime2(3) NOT NULL,
  SalesEndAt datetime2(3) NOT NULL,
  Status varchar(12) NOT NULL CHECK (Status IN ('OPEN','UPCOMING','CLOSED','ARCHIVED')),
  CHECK (StartAt < EndAt AND SalesStartAt < SalesEndAt AND SalesEndAt <= StartAt),
  UNIQUE (EventId, LayoutId)
);
CREATE TABLE dbo.Orders (
  OrderId uniqueidentifier NOT NULL PRIMARY KEY,
  UserId uniqueidentifier NOT NULL REFERENCES dbo.Users(UserId),
  EventId varchar(64) NOT NULL REFERENCES dbo.Events(EventId),
  OrderCode varchar(40) NOT NULL UNIQUE,
  IdempotencyKey varchar(100) COLLATE Latin1_General_100_BIN2 NOT NULL,
  Fingerprint char(64) NOT NULL,
  TotalAmount decimal(13,0) NOT NULL CHECK (TotalAmount >= 0),
  SeatCount tinyint NOT NULL CHECK (SeatCount BETWEEN 1 AND 6),
  Status varchar(20) NOT NULL CHECK (Status IN ('PENDING_PAYMENT','PAID','EXPIRED','CANCELLED','PAYMENT_REVIEW')),
  ExpiresAt datetime2(3) NOT NULL,
  ContactName nvarchar(100) NULL,
  ContactEmail nvarchar(254) NULL,
  ContactPhone nvarchar(24) NULL,
  CreatedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  UNIQUE (UserId, IdempotencyKey),
  UNIQUE (EventId, OrderId)
);
CREATE INDEX IX_Orders_HoldExpiry ON dbo.Orders(Status, ExpiresAt);
CREATE INDEX IX_Orders_User ON dbo.Orders(UserId, CreatedAt DESC);
CREATE TABLE dbo.EventSeats (
  EventSeatId varchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL PRIMARY KEY,
  EventId varchar(64) NOT NULL,
  LayoutId varchar(64) NOT NULL,
  SeatId varchar(90) COLLATE Latin1_General_100_BIN2 NOT NULL,
  Category varchar(12) NOT NULL CHECK (Category IN ('VIP','PREMIUM','STANDARD')),
  Price decimal(12,0) NOT NULL CHECK (Price >= 0),
  Status varchar(12) NOT NULL CHECK (Status IN ('AVAILABLE','HELD','SOLD','BLOCKED')),
  HeldByOrderId uniqueidentifier NULL,
  HoldExpiresAt datetime2(3) NULL,
  Version int NOT NULL DEFAULT 1 CHECK (Version > 0),
  FOREIGN KEY (EventId, LayoutId) REFERENCES dbo.Events(EventId, LayoutId),
  FOREIGN KEY (LayoutId, SeatId) REFERENCES dbo.Seats(LayoutId, SeatId),
  FOREIGN KEY (EventId, HeldByOrderId) REFERENCES dbo.Orders(EventId, OrderId),
  CHECK ((Status = 'HELD' AND HeldByOrderId IS NOT NULL AND HoldExpiresAt IS NOT NULL)
    OR (Status <> 'HELD' AND HeldByOrderId IS NULL AND HoldExpiresAt IS NULL)),
  UNIQUE (EventId, SeatId),
  UNIQUE (EventId, EventSeatId)
);
CREATE INDEX IX_EventSeats_Inventory ON dbo.EventSeats(EventId, Status, Category) INCLUDE (Price, Version);
CREATE INDEX IX_EventSeats_HeldOrder ON dbo.EventSeats(HeldByOrderId) WHERE HeldByOrderId IS NOT NULL;
CREATE TABLE dbo.OrderItems (
  OrderItemId uniqueidentifier NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
  EventId varchar(64) NOT NULL,
  OrderId uniqueidentifier NOT NULL,
  EventSeatId varchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL,
  UnitPrice decimal(12,0) NOT NULL CHECK (UnitPrice >= 0),
  FOREIGN KEY (EventId, OrderId) REFERENCES dbo.Orders(EventId, OrderId),
  FOREIGN KEY (EventId, EventSeatId) REFERENCES dbo.EventSeats(EventId, EventSeatId),
  UNIQUE (OrderId, EventSeatId),
  UNIQUE (OrderItemId, EventSeatId)
);
CREATE TABLE dbo.Payments (
  PaymentId uniqueidentifier NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
  OrderId uniqueidentifier NOT NULL REFERENCES dbo.Orders(OrderId),
  Provider varchar(12) NOT NULL CHECK (Provider = 'LOCAL_DEMO'),
  ProviderReference varchar(100) COLLATE Latin1_General_100_BIN2 NOT NULL,
  Amount decimal(13,0) NOT NULL CHECK (Amount >= 0),
  Status varchar(12) NOT NULL CHECK (Status IN ('SUCCEEDED','FAILED')),
  CreatedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  PaidAt datetime2(3) NULL,
  UNIQUE (OrderId, ProviderReference)
);
CREATE UNIQUE INDEX UX_Payments_Succeeded ON dbo.Payments(OrderId) WHERE Status = 'SUCCEEDED';
CREATE TABLE dbo.Tickets (
  TicketId uniqueidentifier NOT NULL DEFAULT NEWSEQUENTIALID() PRIMARY KEY,
  OrderItemId uniqueidentifier NOT NULL UNIQUE,
  EventSeatId varchar(160) COLLATE Latin1_General_100_BIN2 NOT NULL UNIQUE,
  TicketCode varchar(55) NOT NULL UNIQUE,
  TokenHash char(64) NOT NULL UNIQUE,
  Status varchar(12) NOT NULL DEFAULT 'ISSUED' CHECK (Status IN ('ISSUED','VOID','CHECKED_IN')),
  IssuedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CheckedInAt datetime2(3) NULL,
  FOREIGN KEY (OrderItemId, EventSeatId) REFERENCES dbo.OrderItems(OrderItemId, EventSeatId)
);
CREATE TABLE dbo.AdminAudit (
  AuditId bigint IDENTITY PRIMARY KEY,
  ActorId uniqueidentifier NOT NULL REFERENCES dbo.Users(UserId),
  Action varchar(48) NOT NULL,
  ResourceId varchar(170) NOT NULL,
  CreatedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME()
);
END;
COMMIT;
GO

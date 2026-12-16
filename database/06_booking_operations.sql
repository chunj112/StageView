SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET ANSI_PADDING ON; SET ANSI_WARNINGS ON; SET ARITHABORT ON; SET CONCAT_NULL_YIELDS_NULL ON; SET NUMERIC_ROUNDABORT OFF;
IF DB_NAME() NOT IN (N'STAGEVIEW_DB', N'STAGEVIEW_DB_PHASE06_TEST', N'STAGEVIEW_DB_PHASE07_TEST')
  THROW 51000, 'Select a dedicated StageView database first.', 1;
GO
CREATE OR ALTER PROCEDURE dbo.StageViewBookingLock AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @lock int;
  EXEC @lock = sys.sp_getapplock @Resource='stageview.booking.v1', @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=7000;
  IF @lock < 0 THROW 51013, 'BOOKING_BUSY', 1;
END;
GO
CREATE OR ALTER PROCEDURE dbo.ExpireHolds AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC dbo.StageViewBookingLock;
  DECLARE @now datetime2(3) = SYSUTCDATETIME();
  DECLARE @expired TABLE (Id uniqueidentifier PRIMARY KEY);
  DECLARE @changed TABLE (EventId varchar(64), EventSeatId varchar(160), SeatId varchar(90), Price decimal(12,0), Status varchar(12), Version int);
  UPDATE dbo.Orders SET Status='EXPIRED' OUTPUT inserted.OrderId INTO @expired
    WHERE Status='PENDING_PAYMENT' AND ExpiresAt <= @now;
  UPDATE ES SET Status='AVAILABLE', HeldByOrderId=NULL, HoldExpiresAt=NULL, Version=Version+1
    OUTPUT inserted.EventId, inserted.EventSeatId, inserted.SeatId, inserted.Price, inserted.Status, inserted.Version INTO @changed
    FROM dbo.EventSeats ES JOIN @expired O ON O.Id=ES.HeldByOrderId
    WHERE ES.Status='HELD' AND ES.HoldExpiresAt <= @now;
  COMMIT;
  SELECT * FROM @changed;
END;
GO
CREATE OR ALTER PROCEDURE dbo.CreateStageViewHold
  @UserId uniqueidentifier, @EventId varchar(64), @Ids nvarchar(max),
  @Key varchar(100), @Fingerprint char(64), @Seconds int, @OrderId uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC dbo.StageViewBookingLock;
  DECLARE @existing uniqueidentifier, @previous char(64);
  SELECT @existing=OrderId,@previous=Fingerprint FROM dbo.Orders WHERE UserId=@UserId AND IdempotencyKey=@Key;
  IF @existing IS NOT NULL
  BEGIN
    IF @previous<>@Fingerprint THROW 51014, 'IDEMPOTENCY_MISMATCH', 1;
    COMMIT; SELECT @existing AS OrderId, CAST(0 AS bit) AS Created; RETURN;
  END;
  DECLARE @now datetime2(3) = SYSUTCDATETIME();
  IF NOT EXISTS (SELECT 1 FROM dbo.Events WHERE EventId=@EventId AND Status='OPEN' AND SalesStartAt<=@now AND SalesEndAt>@now)
    THROW 51011, 'SALES_CLOSED', 1;
  IF @Seconds NOT BETWEEN 1 AND 900 THROW 51000, 'INVALID_DURATION', 1;
  DECLARE @wanted TABLE (Id varchar(160) COLLATE Latin1_General_100_BIN2 PRIMARY KEY);
  INSERT @wanted SELECT DISTINCT CONVERT(varchar(160), [value]) COLLATE Latin1_General_100_BIN2 FROM OPENJSON(@Ids);
  DECLARE @count int = (SELECT COUNT(*) FROM @wanted);
  IF @count NOT BETWEEN 1 AND 6 OR @count <> (SELECT COUNT(*) FROM OPENJSON(@Ids))
    THROW 51000, 'INVALID_SEATS', 1;
  DECLARE @items TABLE (Id varchar(160) COLLATE Latin1_General_100_BIN2 PRIMARY KEY, Price decimal(12,0));
  DECLARE @seat varchar(160), @price decimal(12,0);
  DECLARE ordered CURSOR LOCAL FAST_FORWARD FOR SELECT Id FROM @wanted ORDER BY Id;
  OPEN ordered;
  FETCH NEXT FROM ordered INTO @seat;
  WHILE @@FETCH_STATUS=0
  BEGIN
    SET @price=NULL;
    SELECT @price=Price FROM dbo.EventSeats WITH (UPDLOCK,HOLDLOCK)
      WHERE EventSeatId=@seat COLLATE Latin1_General_100_BIN2 AND EventId=@EventId AND Status='AVAILABLE';
    IF @price IS NULL THROW 51012, 'SEAT_CONFLICT', 1;
    INSERT @items VALUES (@seat,@price);
    FETCH NEXT FROM ordered INTO @seat;
  END;
  CLOSE ordered;
  DEALLOCATE ordered;
  DECLARE @expires datetime2(3)=DATEADD(second,@Seconds,@now);
  INSERT dbo.Orders(OrderId, UserId, EventId, OrderCode, IdempotencyKey, Fingerprint, TotalAmount, SeatCount, Status, ExpiresAt)
    SELECT @OrderId,@UserId,@EventId,CONCAT('SV-',CONVERT(varchar(36),@OrderId)),@Key,@Fingerprint,SUM(Price),@count,'PENDING_PAYMENT',@expires FROM @items;
  INSERT dbo.OrderItems(EventId,OrderId,EventSeatId,UnitPrice) SELECT @EventId,@OrderId,Id,Price FROM @items;
  DECLARE @changed TABLE (EventId varchar(64), EventSeatId varchar(160), SeatId varchar(90), Price decimal(12,0), Status varchar(12), Version int);
  UPDATE ES SET Status='HELD',HeldByOrderId=@OrderId,HoldExpiresAt=@expires,Version=Version+1
    OUTPUT inserted.EventId, inserted.EventSeatId, inserted.SeatId, inserted.Price, inserted.Status, inserted.Version INTO @changed
    FROM dbo.EventSeats ES JOIN @items I ON I.Id=ES.EventSeatId WHERE ES.EventId=@EventId AND ES.Status='AVAILABLE';
  IF @@ROWCOUNT<>@count THROW 51012, 'SEAT_CONFLICT', 1;
  COMMIT;
  SELECT @OrderId AS OrderId, CAST(1 AS bit) AS Created;
  SELECT * FROM @changed;
END;
GO
CREATE OR ALTER PROCEDURE dbo.CancelStageViewHold @UserId uniqueidentifier,@OrderId uniqueidentifier AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC dbo.StageViewBookingLock;
  DECLARE @status varchar(20), @now datetime2(3)=SYSUTCDATETIME(), @expiry datetime2(3);
  SELECT @status=Status,@expiry=ExpiresAt FROM dbo.Orders WITH (UPDLOCK)
    WHERE UserId=@UserId AND OrderId=@OrderId;
  IF @status IS NULL THROW 51015, 'NOT_FOUND', 1;
  IF @status NOT IN ('PENDING_PAYMENT','CANCELLED','EXPIRED') THROW 51016, 'ORDER_STATE', 1;
  DECLARE @changed TABLE (EventId varchar(64), EventSeatId varchar(160), SeatId varchar(90), Price decimal(12,0), Status varchar(12), Version int);
  IF @status='PENDING_PAYMENT'
  BEGIN
    UPDATE dbo.Orders SET Status=CASE WHEN @expiry<=@now THEN 'EXPIRED' ELSE 'CANCELLED' END WHERE OrderId=@OrderId;
    UPDATE dbo.EventSeats SET Status='AVAILABLE',HeldByOrderId=NULL,HoldExpiresAt=NULL,Version=Version+1
      OUTPUT inserted.EventId, inserted.EventSeatId, inserted.SeatId, inserted.Price, inserted.Status, inserted.Version INTO @changed
      WHERE Status='HELD' AND HeldByOrderId=@OrderId;
  END;
  COMMIT;
  SELECT * FROM @changed;
END;
GO
CREATE OR ALTER PROCEDURE dbo.FinalizeStageViewDemo @UserId uniqueidentifier,@OrderId uniqueidentifier,
  @Reference varchar(100),@Result varchar(12)
AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC dbo.StageViewBookingLock;
  IF @Result NOT IN ('SUCCEEDED','FAILED') THROW 51000, 'INVALID_RESULT', 1;
  DECLARE @status varchar(20), @expiry datetime2(3), @amount decimal(13,0), @count int, @contact nvarchar(254);
  DECLARE @now datetime2(3)=SYSUTCDATETIME(), @previous varchar(12);
  SELECT @status=Status,@expiry=ExpiresAt,@amount=TotalAmount,@count=SeatCount,@contact=ContactEmail
    FROM dbo.Orders WITH (UPDLOCK) WHERE UserId=@UserId AND OrderId=@OrderId;
  IF @status IS NULL THROW 51015, 'NOT_FOUND', 1;
  SELECT @previous=Status FROM dbo.Payments WHERE OrderId=@OrderId AND ProviderReference=@Reference;
  IF @previous IS NOT NULL AND @previous<>@Result THROW 51014, 'IDEMPOTENCY_MISMATCH', 1;
  DECLARE @changed TABLE (EventId varchar(64), EventSeatId varchar(160), SeatId varchar(90), Price decimal(12,0), Status varchar(12), Version int);
  IF @previous IS NOT NULL OR (@status='PAID' AND @Result='SUCCEEDED')
  BEGIN
    COMMIT; SELECT * FROM @changed; RETURN;
  END;
  IF @status<>'PENDING_PAYMENT' OR @expiry<=@now OR @contact IS NULL THROW 51016, 'ORDER_STATE', 1;
  INSERT dbo.Payments(OrderId,Provider,ProviderReference,Amount,Status,PaidAt)
    VALUES (@OrderId,'LOCAL_DEMO',@Reference,@amount,@Result,CASE WHEN @Result='SUCCEEDED' THEN @now END);
  IF @Result='SUCCEEDED'
  BEGIN
    UPDATE dbo.EventSeats SET Status='SOLD',HeldByOrderId=NULL,HoldExpiresAt=NULL,Version=Version+1
      OUTPUT inserted.EventId, inserted.EventSeatId, inserted.SeatId, inserted.Price, inserted.Status, inserted.Version INTO @changed
      WHERE Status='HELD' AND HeldByOrderId=@OrderId AND HoldExpiresAt>@now;
    IF @@ROWCOUNT<>@count THROW 51016, 'ORDER_STATE', 1;
    DECLARE @issued TABLE (ItemId uniqueidentifier,SeatId varchar(160),Code uniqueidentifier NOT NULL DEFAULT NEWID());
    INSERT @issued(ItemId,SeatId) SELECT OrderItemId,EventSeatId FROM dbo.OrderItems WHERE OrderId=@OrderId;
    INSERT dbo.Tickets(OrderItemId,EventSeatId,TicketCode,TokenHash)
      SELECT ItemId,SeatId,CONCAT('DEMO-',CONVERT(varchar(36),Code)),
      CONVERT(char(64),HASHBYTES('SHA2_256',CONVERT(varchar(36),Code)),2) FROM @issued;
    UPDATE dbo.Orders SET Status='PAID' WHERE OrderId=@OrderId;
  END;
  COMMIT;
  SELECT * FROM @changed;
END;
GO
CREATE OR ALTER PROCEDURE dbo.ChangeStageViewSeats
  @ActorId uniqueidentifier,@EventId varchar(64),@EventSeatId varchar(160)=NULL,
  @Category varchar(12)=NULL,@Status varchar(12)=NULL,@Price decimal(12,0)=NULL
AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC dbo.StageViewBookingLock;
  DECLARE @changed TABLE (EventId varchar(64), EventSeatId varchar(160), SeatId varchar(90), Price decimal(12,0), Status varchar(12), Version int);
  IF @EventSeatId IS NOT NULL AND @Status IN ('AVAILABLE','BLOCKED')
  BEGIN
    UPDATE dbo.EventSeats SET Status=@Status, Version=Version+1
      OUTPUT inserted.EventId, inserted.EventSeatId, inserted.SeatId, inserted.Price, inserted.Status, inserted.Version INTO @changed
      WHERE EventId=@EventId AND EventSeatId=@EventSeatId COLLATE Latin1_General_100_BIN2 AND Status IN ('AVAILABLE','BLOCKED') AND Status<>@Status;
    IF NOT EXISTS (SELECT 1 FROM dbo.EventSeats WHERE EventId=@EventId AND EventSeatId=@EventSeatId COLLATE Latin1_General_100_BIN2 AND Status=@Status)
      THROW 51016, 'INVALID_SEAT_TRANSITION', 1;
  END
  ELSE IF @Category IN ('VIP','PREMIUM','STANDARD') AND @Price>=0
  BEGIN
    UPDATE dbo.EventSeats SET Price=@Price,Version=Version+1
      OUTPUT inserted.EventId, inserted.EventSeatId, inserted.SeatId, inserted.Price, inserted.Status, inserted.Version INTO @changed
      WHERE EventId=@EventId AND Category=@Category AND Status IN ('AVAILABLE','BLOCKED') AND Price<>@Price;
  END
  ELSE THROW 51000, 'INVALID_SEAT_CHANGE', 1;
  INSERT dbo.AdminAudit(ActorId,Action,ResourceId) VALUES (@ActorId,CASE WHEN @EventSeatId IS NULL THEN 'seat.price' ELSE 'seat.status' END,COALESCE(@EventSeatId,@EventId));
  COMMIT;
  SELECT * FROM @changed;
END;
GO

SET ANSI_NULLS ON; SET QUOTED_IDENTIFIER ON; SET ANSI_PADDING ON; SET ANSI_WARNINGS ON; SET ARITHABORT ON; SET CONCAT_NULL_YIELDS_NULL ON; SET NUMERIC_ROUNDABORT OFF;
IF DB_NAME() <> N'STAGEVIEW_DB_PHASE07_TEST'
  THROW 51000, 'Phase 07 requires the isolated test database.', 1;
GO
IF OBJECT_ID('dbo.PaymentAttempts') IS NULL
BEGIN
  BEGIN TRANSACTION;
  CREATE TABLE dbo.PaymentAttempts (
    PaymentId uniqueidentifier PRIMARY KEY,
    OrderId uniqueidentifier NOT NULL REFERENCES dbo.Orders(OrderId),
    RequestKey varchar(100) COLLATE Latin1_General_100_BIN2 NOT NULL,
    Amount decimal(13,0) NOT NULL CHECK (Amount >= 0),
    Status varchar(16) NOT NULL CHECK (Status IN ('PENDING','PROCESSING','FAILED','TIMED_OUT','CANCELLED','SUCCEEDED','REVIEW')),
    TransactionRef varchar(100) COLLATE Latin1_General_100_BIN2 NULL,
    CreatedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
    UNIQUE(OrderId, RequestKey)
  );
  CREATE UNIQUE INDEX UX_PaymentAttempts_Transaction ON dbo.PaymentAttempts(TransactionRef) WHERE TransactionRef IS NOT NULL;
  CREATE TABLE dbo.PaymentDeliveries (
    DeliveryId varchar(100) COLLATE Latin1_General_100_BIN2 PRIMARY KEY,
    PaymentId uniqueidentifier NULL REFERENCES dbo.PaymentAttempts(PaymentId),
    TransactionRef varchar(100) COLLATE Latin1_General_100_BIN2 NOT NULL,
    Fingerprint char(64) NOT NULL,
    Decision varchar(32) NOT NULL,
    ReceivedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME()
  );
  CREATE INDEX IX_PaymentDeliveries_Payment ON dbo.PaymentDeliveries(PaymentId,ReceivedAt);
  CREATE TABLE dbo.DevMailOutbox (
    OrderId uniqueidentifier PRIMARY KEY REFERENCES dbo.Orders(OrderId),
    Status varchar(20) NOT NULL DEFAULT 'DEMO_QUEUED' CHECK (Status IN ('DEMO_QUEUED','DEMO_RECORDED')),
    CreatedAt datetime2(3) NOT NULL DEFAULT SYSUTCDATETIME()
  );
  COMMIT;
END;
GO
CREATE OR ALTER PROCEDURE dbo.StartStageViewPayment
  @UserId uniqueidentifier, @OrderId uniqueidentifier, @PaymentId uniqueidentifier, @RequestKey varchar(100)
AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC dbo.StageViewBookingLock;
  DECLARE @status varchar(20), @amount decimal(13,0), @expiry datetime2(3), @contact nvarchar(254);
  SELECT @status=Status,@amount=TotalAmount,@expiry=ExpiresAt,@contact=ContactEmail
  FROM dbo.Orders WHERE OrderId=@OrderId AND UserId=@UserId;
  IF @status IS NULL THROW 51015, 'NOT_FOUND', 1;
  DECLARE @id uniqueidentifier;
  SELECT @id=PaymentId FROM dbo.PaymentAttempts WHERE OrderId=@OrderId AND RequestKey=@RequestKey;
  IF @id IS NULL
  BEGIN
    IF @status<>'PENDING_PAYMENT' OR @expiry<=SYSUTCDATETIME() OR @contact IS NULL
      THROW 51016, 'ORDER_STATE', 1;
    SET @id=@PaymentId;
    INSERT dbo.PaymentAttempts(PaymentId,OrderId,RequestKey,Amount,Status) VALUES(@id,@OrderId,@RequestKey,@amount,'PENDING');
  END;
  COMMIT;
  SELECT @id AS id;
END;
GO
CREATE OR ALTER PROCEDURE dbo.ApplyStageViewWebhook
  @PaymentId uniqueidentifier, @OrderId uniqueidentifier, @DeliveryId varchar(100), @TransactionRef varchar(100),
  @Fingerprint char(64), @Amount decimal(13,0), @Currency varchar(3), @Result varchar(16)
AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC dbo.StageViewBookingLock;
  DECLARE @changed TABLE (EventId varchar(64),EventSeatId varchar(160),SeatId varchar(90),Price decimal(12,0),Status varchar(12),Version int);
  DECLARE @previous char(64), @decision varchar(32);
  SELECT @previous=Fingerprint,@decision=Decision FROM dbo.PaymentDeliveries WHERE DeliveryId=@DeliveryId;
  IF @previous IS NOT NULL
  BEGIN
    IF @previous<>@Fingerprint THROW 51014, 'IDEMPOTENCY_MISMATCH', 1;
    COMMIT; SELECT @decision AS decision, CAST(1 AS bit) AS duplicate; SELECT * FROM @changed; RETURN;
  END;
  DECLARE @actualOrder uniqueidentifier, @expected decimal(13,0), @attemptState varchar(16), @bound varchar(100);
  SELECT @actualOrder=OrderId,@expected=Amount,@attemptState=Status,@bound=TransactionRef
    FROM dbo.PaymentAttempts WHERE PaymentId=@PaymentId;
  IF @actualOrder IS NULL OR @actualOrder<>@OrderId SET @decision='WRONG_ORDER';
  ELSE IF @Currency<>'VND' OR @expected<>@Amount SET @decision='WRONG_AMOUNT';
  ELSE IF (@bound IS NOT NULL AND @bound COLLATE Latin1_General_100_BIN2<>@TransactionRef COLLATE Latin1_General_100_BIN2)
    OR EXISTS(SELECT 1 FROM dbo.PaymentAttempts WHERE TransactionRef=@TransactionRef AND PaymentId<>@PaymentId)
    SET @decision='DUPLICATE_REFERENCE';
  ELSE IF @attemptState IN ('SUCCEEDED','REVIEW') OR (@attemptState IN ('FAILED','CANCELLED','TIMED_OUT') AND @Result<>'SUCCEEDED')
    SET @decision='ALREADY_FINAL';
  ELSE
  BEGIN
    DECLARE @now datetime2(3)=SYSUTCDATETIME(), @orderState varchar(20), @expiry datetime2(3), @count int;
    SELECT @orderState=Status,@expiry=ExpiresAt,@count=SeatCount FROM dbo.Orders WITH (UPDLOCK) WHERE OrderId=@OrderId;
    UPDATE dbo.PaymentAttempts SET TransactionRef=@TransactionRef,Status=@Result,UpdatedAt=@now WHERE PaymentId=@PaymentId;
    SET @decision=@Result;
    IF @Result='SUCCEEDED'
    BEGIN
      IF @orderState='PENDING_PAYMENT' AND @expiry>@now AND @attemptState IN ('PENDING','PROCESSING')
        AND @count=(SELECT COUNT(*) FROM dbo.OrderItems I JOIN dbo.EventSeats ES ON ES.EventSeatId=I.EventSeatId
          WHERE I.OrderId=@OrderId AND ES.Status='HELD' AND ES.HeldByOrderId=@OrderId AND ES.HoldExpiresAt>@now)
      BEGIN
        UPDATE ES SET Status='SOLD',HeldByOrderId=NULL,HoldExpiresAt=NULL,Version=Version+1
          OUTPUT inserted.EventId,inserted.EventSeatId,inserted.SeatId,inserted.Price,inserted.Status,inserted.Version INTO @changed
          FROM dbo.EventSeats ES JOIN dbo.OrderItems I ON I.EventSeatId=ES.EventSeatId
          WHERE I.OrderId=@OrderId AND ES.HeldByOrderId=@OrderId;
        DECLARE @issued TABLE (ItemId uniqueidentifier,SeatId varchar(160),TicketId uniqueidentifier DEFAULT NEWID(),Code uniqueidentifier DEFAULT NEWID());
        INSERT @issued(ItemId,SeatId) SELECT OrderItemId,EventSeatId FROM dbo.OrderItems WHERE OrderId=@OrderId;
        INSERT dbo.Tickets(TicketId,OrderItemId,EventSeatId,TicketCode,TokenHash)
          SELECT TicketId,ItemId,SeatId,CONCAT('DEMO-',CONVERT(varchar(36),Code)),
            CONVERT(char(64),HASHBYTES('SHA2_256',CONVERT(varchar(36),Code)),2) FROM @issued;
        UPDATE dbo.Orders SET Status='PAID' WHERE OrderId=@OrderId;
        INSERT dbo.Payments(OrderId,Provider,ProviderReference,Amount,Status,PaidAt)
          VALUES (@OrderId,'LOCAL_DEMO',@TransactionRef,@Amount,'SUCCEEDED',@now);
        INSERT dbo.DevMailOutbox(OrderId) VALUES(@OrderId);
      END
      ELSE
      BEGIN
        SET @decision='REVIEW';
        UPDATE dbo.PaymentAttempts SET Status='REVIEW' WHERE PaymentId=@PaymentId;
        UPDATE dbo.Orders SET Status='PAYMENT_REVIEW' WHERE OrderId=@OrderId AND Status<>'PAID';
        UPDATE dbo.EventSeats SET Status='AVAILABLE',HeldByOrderId=NULL,HoldExpiresAt=NULL,Version=Version+1
          OUTPUT inserted.EventId,inserted.EventSeatId,inserted.SeatId,inserted.Price,inserted.Status,inserted.Version INTO @changed
          WHERE HeldByOrderId=@OrderId AND Status='HELD';
      END;
    END;
  END;
  INSERT dbo.PaymentDeliveries(DeliveryId,PaymentId,TransactionRef,Fingerprint,Decision)
    VALUES(@DeliveryId,CASE WHEN @actualOrder IS NOT NULL THEN @PaymentId END,@TransactionRef,@Fingerprint,@decision);
  COMMIT;
  SELECT @decision AS decision, CAST(0 AS bit) AS duplicate;
  SELECT * FROM @changed;
END;
GO
CREATE OR ALTER PROCEDURE dbo.CheckInStageViewTicket
  @ActorId uniqueidentifier, @EventId varchar(64), @TicketId uniqueidentifier=NULL, @Code varchar(55)=NULL
AS
BEGIN
  SET NOCOUNT ON; SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  DECLARE @id uniqueidentifier,@event varchar(64),@state varchar(12);
  SELECT @id=T.TicketId,@event=I.EventId,@state=T.Status
    FROM dbo.Tickets T WITH (UPDLOCK,HOLDLOCK) JOIN dbo.OrderItems I ON I.OrderItemId=T.OrderItemId
    WHERE (@TicketId IS NOT NULL AND T.TicketId=@TicketId) OR (@TicketId IS NULL AND T.TicketCode=@Code);
  IF @id IS NULL THROW 51015,'NOT_FOUND',1;
  IF @event<>@EventId THROW 51017,'WRONG_EVENT',1;
  IF @state='VOID' THROW 51018,'TICKET_VOID',1;
  IF @state='CHECKED_IN' THROW 51019,'ALREADY_CHECKED_IN',1;
  UPDATE dbo.Tickets SET Status='CHECKED_IN',CheckedInAt=SYSUTCDATETIME() WHERE TicketId=@id AND Status='ISSUED';
  IF @@ROWCOUNT<>1 THROW 51019,'ALREADY_CHECKED_IN',1;
  INSERT dbo.AdminAudit(ActorId,Action,ResourceId) VALUES(@ActorId,'ticket.checkin',CONVERT(varchar(36),@id));
  COMMIT;
  SELECT @id AS id;
END;
GO

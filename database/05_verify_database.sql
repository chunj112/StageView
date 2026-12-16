IF DB_NAME() NOT IN (N'STAGEVIEW_DB', N'STAGEVIEW_DB_PHASE06_TEST', N'STAGEVIEW_DB_PHASE07_TEST')
    THROW 51000, 'Select a dedicated StageView database first.', 1;
SET NOCOUNT ON;
IF (SELECT COUNT(*) FROM dbo.Seats WHERE LayoutId = 'stageview-arena-v1') <> 1200
  THROW 51001, 'Unexpected StageView seat count.', 1;
IF (SELECT COUNT(*) FROM dbo.Events WHERE EventId IN ('midnight-frequencies','neon-sessions','afterglow-live')) <> 3
  THROW 51002, 'Seed event catalog incomplete.', 1;
IF EXISTS (SELECT 1 FROM dbo.Events E LEFT JOIN dbo.EventSeats S ON S.EventId = E.EventId
  WHERE E.EventId IN ('midnight-frequencies','neon-sessions','afterglow-live')
  GROUP BY E.EventId HAVING COUNT(S.EventSeatId) <> 1200)
  THROW 51002, 'Seed event inventory incomplete.', 1;
SELECT SectionCode, COUNT(*) AS Seats FROM dbo.Seats S JOIN dbo.Sections T ON T.SectionId = S.SectionId
WHERE T.LayoutId = 'stageview-arena-v1' GROUP BY SectionCode ORDER BY SectionCode;
SELECT EventId, Status, COUNT(*) AS Seats FROM dbo.EventSeats GROUP BY EventId, Status ORDER BY EventId, Status;

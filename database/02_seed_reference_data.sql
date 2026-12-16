-- Reference values are enforced by CHECK constraints; no accounts or secrets are seeded.
IF DB_NAME() NOT IN (N'STAGEVIEW_DB', N'STAGEVIEW_DB_PHASE06_TEST', N'STAGEVIEW_DB_PHASE07_TEST')
    THROW 51000, 'Select a dedicated StageView database first.', 1;
SELECT Role, Label FROM (VALUES ('CUSTOMER', 'Customer'), ('ADMIN', 'Administrator'), ('CHECKIN_STAFF', 'Reserved')) AS Roles(Role, Label);

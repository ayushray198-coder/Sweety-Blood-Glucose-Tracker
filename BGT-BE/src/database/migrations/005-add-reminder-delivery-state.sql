ALTER TABLE reminder_logs
  ADD COLUMN IF NOT EXISTS delivery_status TEXT NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_error TEXT;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conname = 'reminder_logs_delivery_status_chk'
       AND conrelid = 'reminder_logs'::regclass
  ) THEN
    ALTER TABLE reminder_logs
      ADD CONSTRAINT reminder_logs_delivery_status_chk
      CHECK (delivery_status IN ('PENDING', 'SENDING', 'SENT', 'FAILED'));
  END IF;
END
$migration$;

CREATE INDEX IF NOT EXISTS reminder_logs_pending_delivery_idx
  ON reminder_logs (reminder_date, delivery_status, claimed_at);

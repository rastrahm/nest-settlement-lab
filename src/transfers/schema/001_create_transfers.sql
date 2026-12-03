-- Reference schema for nest-settlement-lab (Phase 1).
-- Lab default uses TypeORM synchronize=true; keep this SQL as the documented shape.
-- UNIQUE(idempotency_key) is the idempotency backstop.

CREATE TYPE transfer_status AS ENUM (
  'accepted',
  'processing',
  'settled',
  'failed'
);

CREATE TABLE IF NOT EXISTS transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key varchar(255) NOT NULL,
  amount numeric(18, 2) NOT NULL,
  currency varchar(16) NOT NULL,
  from_account varchar(255) NOT NULL,
  to_account varchar(255) NOT NULL,
  status transfer_status NOT NULL DEFAULT 'accepted',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_transfers_idempotency_key UNIQUE (idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_transfers_status ON transfers (status);

-- Objectifs d'épargne : la fonctionnalité servie par Prisma Postgres.
-- Les dates sont des millisecondes Unix, d'où BIGINT (INTEGER déborde).
CREATE TABLE IF NOT EXISTS goals (
  id TEXT PRIMARY KEY,
  owner_sub TEXT NOT NULL,
  name TEXT NOT NULL,
  target BIGINT NOT NULL DEFAULT 0,
  saved BIGINT NOT NULL DEFAULT 0,
  target_date TEXT,
  hue INTEGER NOT NULL DEFAULT 220,
  note TEXT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS goals_owner ON goals(owner_sub, created_at DESC);

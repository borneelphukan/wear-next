-- Baseline schema mirrored from the archived Prisma schema
-- (db/legacy-prisma/schema.prisma).
--
-- Written idempotently so it can be applied to the existing database as well
-- as to a brand-new one.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'AdminRole') THEN
        CREATE TYPE "AdminRole" AS ENUM ('CEO', 'PROJECT_MANAGER', 'SALES', 'HR');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS admins (
    id          SERIAL PRIMARY KEY,
    email       TEXT NOT NULL,
    password    TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName"  TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "darkMode"  BOOLEAN NOT NULL DEFAULT false,
    role        "AdminRole" NOT NULL DEFAULT 'CEO'
);
CREATE UNIQUE INDEX IF NOT EXISTS admins_email_key ON admins (email);

CREATE TABLE IF NOT EXISTS users (
    id           SERIAL PRIMARY KEY,
    email        TEXT NOT NULL,
    password     TEXT NOT NULL,
    "firstName"  TEXT NOT NULL,
    "lastName"   TEXT NOT NULL,
    phone        TEXT,
    "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"  TIMESTAMP(3) NOT NULL,
    "darkMode"   BOOLEAN NOT NULL DEFAULT false,
    "useCelsius" BOOLEAN NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (email);

CREATE TABLE IF NOT EXISTS activity_logs (
    id          SERIAL PRIMARY KEY,
    "userId"    INTEGER NOT NULL,
    date        TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS activity_logs_userId_date_key
    ON activity_logs ("userId", date);

CREATE TABLE IF NOT EXISTS devices (
    id              SERIAL PRIMARY KEY,
    "userId"        INTEGER NOT NULL,
    name            TEXT NOT NULL,
    "macAddress"    TEXT NOT NULL,
    "batteryLevel"  INTEGER,
    "firmwareVersion" TEXT NOT NULL,
    "pairedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMP(3) NOT NULL,
    CONSTRAINT devices_userId_fkey FOREIGN KEY ("userId")
        REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS wardrobes (
    id           SERIAL PRIMARY KEY,
    "userId"     INTEGER NOT NULL,
    apparel_name TEXT NOT NULL,
    photo        TEXT,
    type         TEXT NOT NULL,
    material     TEXT NOT NULL,
    color        TEXT NOT NULL,
    season       TEXT NOT NULL,
    event        TEXT NOT NULL,
    date_added   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT wardrobes_userId_fkey FOREIGN KEY ("userId")
        REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS calendar_events (
    id          SERIAL PRIMARY KEY,
    "userId"    INTEGER NOT NULL,
    title       TEXT NOT NULL,
    type        TEXT NOT NULL,
    time        TEXT,
    "from"      TEXT,
    "to"        TEXT,
    "dateKey"   TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT calendar_events_userId_fkey FOREIGN KEY ("userId")
        REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
);

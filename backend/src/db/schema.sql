-- =====================================================================
-- HMS 360 — PostgreSQL schema   
-- Run with:  npm run db:init      (or: psql "$DATABASE_URL" -f src/db/schema.sql)
-- Safe to run more than once (IF NOT EXISTS everywhere).
--
-- Every tenant-owned table has hospital_id, and every query in the API
-- filters on it (WHERE hospital_id = $1, where $1 comes from the JWT).
-- =====================================================================

CREATE TABLE IF NOT EXISTS hospitals (
  id          SERIAL PRIMARY KEY,
  name        TEXT        NOT NULL,
  code        TEXT        NOT NULL UNIQUE,
  city        TEXT        NOT NULL,
  currency    TEXT        NOT NULL DEFAULT 'INR',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One admin user per hospital
CREATE TABLE IF NOT EXISTS users (
  id             SERIAL PRIMARY KEY,
  hospital_id    INT         NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  email          TEXT        NOT NULL UNIQUE,
  password_hash  TEXT        NOT NULL,
  name           TEXT        NOT NULL,
  role           TEXT        NOT NULL DEFAULT 'ADMIN' CHECK (role IN ('ADMIN')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_users_hospital ON users(hospital_id);

CREATE TABLE IF NOT EXISTS departments (
  id           SERIAL PRIMARY KEY,
  hospital_id  INT         NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  name         TEXT        NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (hospital_id, name)
);

CREATE TABLE IF NOT EXISTS doctors (
  id              SERIAL PRIMARY KEY,
  hospital_id     INT         NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  department_id   INT         NOT NULL REFERENCES departments(id),
  name            TEXT        NOT NULL,
  specialization  TEXT        NOT NULL,
  email           TEXT        NOT NULL,
  phone           TEXT        NOT NULL,
  experience_yrs  INT         NOT NULL DEFAULT 0,
  availability    TEXT        NOT NULL DEFAULT 'AVAILABLE'
                  CHECK (availability IN ('AVAILABLE', 'UNAVAILABLE', 'ON_LEAVE')),
  shift_start     TEXT        NOT NULL,   -- "09:00"
  shift_end       TEXT        NOT NULL,   -- "17:00"
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_doctors_hospital ON doctors(hospital_id);

CREATE TABLE IF NOT EXISTS patients (
  id             SERIAL PRIMARY KEY,
  hospital_id    INT         NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  code           TEXT        NOT NULL,          -- e.g. PT0025, unique per hospital
  name           TEXT        NOT NULL,
  gender         TEXT        NOT NULL CHECK (gender IN ('MALE', 'FEMALE')),
  date_of_birth  DATE        NOT NULL,
  phone          TEXT        NOT NULL,
  blood_group    TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (hospital_id, code)
);
CREATE INDEX IF NOT EXISTS idx_patients_hospital ON patients(hospital_id);

CREATE TABLE IF NOT EXISTS appointments (
  id             SERIAL PRIMARY KEY,
  hospital_id    INT           NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  patient_id     INT           NOT NULL REFERENCES patients(id),
  doctor_id      INT           NOT NULL REFERENCES doctors(id),
  department_id  INT           NOT NULL REFERENCES departments(id),
  scheduled_at   TIMESTAMPTZ   NOT NULL,
  duration_min   INT           NOT NULL DEFAULT 60,
  session_type   TEXT          NOT NULL DEFAULT 'VISIT'
                 CHECK (session_type IN ('VISIT', 'CONSULTATION', 'FOLLOW_UP', 'EMERGENCY')),
  status         TEXT          NOT NULL DEFAULT 'SCHEDULED'
                 CHECK (status IN ('PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
  diagnosis      TEXT,
  fee            NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT now()
);
-- Dashboard queries filter by hospital + date range
CREATE INDEX IF NOT EXISTS idx_appt_hospital_scheduled ON appointments(hospital_id, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_appt_hospital_status    ON appointments(hospital_id, status);
CREATE INDEX IF NOT EXISTS idx_appt_patient_scheduled  ON appointments(patient_id, scheduled_at);

CREATE TABLE IF NOT EXISTS patient_reports (
  id              SERIAL PRIMARY KEY,
  hospital_id     INT         NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  patient_id      INT         NOT NULL REFERENCES patients(id),
  appointment_id  INT         REFERENCES appointments(id),
  type            TEXT        NOT NULL
                  CHECK (type IN ('BLOOD_TEST', 'HEMOGLOBIN', 'X_RAY', 'MRI_SCAN', 'CT_SCAN', 'ECG', 'ULTRASOUND')),
  title           TEXT        NOT NULL,
  file_url        TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reports_hospital_created ON patient_reports(hospital_id, created_at);

CREATE TABLE IF NOT EXISTS transactions (
  id              SERIAL PRIMARY KEY,
  hospital_id     INT           NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
  patient_id      INT           REFERENCES patients(id),
  appointment_id  INT           REFERENCES appointments(id),
  type            TEXT          NOT NULL DEFAULT 'PAYMENT' CHECK (type IN ('PAYMENT', 'REFUND')),
  status          TEXT          NOT NULL DEFAULT 'SUCCESS' CHECK (status IN ('SUCCESS', 'FAILED', 'PENDING')),
  method          TEXT          NOT NULL CHECK (method IN ('CASH', 'CARD', 'UPI', 'INSURANCE')),
  amount          NUMERIC(12,2) NOT NULL,
  description     TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tx_hospital_created ON transactions(hospital_id, created_at);

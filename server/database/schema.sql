-- Initial schema for a new CareerPilot PostgreSQL database.
BEGIN;

CREATE TABLE users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name varchar(120) NOT NULL CHECK (length(btrim(name)) > 0),
  email varchar(254) NOT NULL UNIQUE
    CHECK (length(email) > 0 AND email = lower(btrim(email))),
  password_hash text NOT NULL CHECK (length(password_hash) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE applications (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company varchar(160) NOT NULL CHECK (length(btrim(company)) > 0),
  role varchar(160) NOT NULL CHECK (length(btrim(role)) > 0),
  status text NOT NULL DEFAULT 'Saved'
    CHECK (status IN ('Saved', 'Applied', 'Interview', 'Offered', 'Rejected')),
  applied_date date,
  notes varchar(4000) NOT NULL CHECK (length(btrim(notes)) > 0),
  job_url varchar(2048),
  source text CHECK (source IN ('LinkedIn', 'Naukri', 'Indeed', 'Referral', 'Company website', 'Other')),
  location varchar(200),
  priority text CHECK (priority IN ('Low', 'Medium', 'High')),
  last_contact_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status = 'Saved' OR applied_date IS NOT NULL)
);

CREATE TABLE status_history (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id integer NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  old_status text CHECK (old_status IN ('Saved', 'Applied', 'Interview', 'Offered', 'Rejected')),
  new_status text NOT NULL CHECK (new_status IN ('Saved', 'Applied', 'Interview', 'Offered', 'Rejected')),
  changed_at timestamptz NOT NULL DEFAULT now(),
  CHECK (old_status IS DISTINCT FROM new_status)
);

CREATE TABLE interviews (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id integer NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  title varchar(160) NOT NULL CHECK (length(btrim(title)) > 0),
  interview_round varchar(100) NOT NULL CHECK (length(btrim(interview_round)) > 0),
  scheduled_at timestamptz NOT NULL,
  meeting_url varchar(2048),
  notes varchar(4000) NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Scheduled'
    CHECK (status IN ('Scheduled', 'Completed', 'Cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE follow_ups (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id integer NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  reminder_at date NOT NULL,
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (is_completed = (completed_at IS NOT NULL))
);

CREATE INDEX applications_owner_date_idx ON applications(user_id, applied_date DESC NULLS LAST, id DESC);
CREATE INDEX applications_owner_status_idx ON applications(user_id, status);
CREATE INDEX status_history_application_time_idx ON status_history(application_id, changed_at, id);
CREATE UNIQUE INDEX status_history_one_creation_idx ON status_history(application_id) WHERE old_status IS NULL;
CREATE INDEX interviews_application_time_idx ON interviews(application_id, scheduled_at, id);
CREATE INDEX follow_ups_application_date_idx ON follow_ups(application_id, reminder_at, id);
CREATE UNIQUE INDEX follow_ups_one_pending_idx ON follow_ups(application_id) WHERE NOT is_completed;

COMMIT;

CREATE TABLE app_private.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL CHECK (length(btrim(name)) > 0),
  email varchar(254) NOT NULL UNIQUE
    CHECK (length(email) > 0 AND email = lower(btrim(email))),
  password_hash text NOT NULL CHECK (length(password_hash) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE app_private.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL
    REFERENCES app_private.users(id) ON DELETE CASCADE,

  company varchar(160) NOT NULL CHECK (length(btrim(company)) > 0),
  job_role varchar(160) NOT NULL CHECK (length(btrim(job_role)) > 0),

  status text NOT NULL DEFAULT 'Saved'
    CHECK (status IN (
      'Saved', 'Applied', 'Interview', 'Offered', 'Rejected'
    )),

  applied_date date,
  notes varchar(4000) NOT NULL CHECK (length(btrim(notes)) > 0),
  job_url varchar(2048),

  source text CHECK (source IN (
    'LinkedIn', 'Naukri', 'Indeed',
    'Referral', 'Company website', 'Other'
  )),

  location varchar(200),
  priority text CHECK (priority IN ('Low', 'Medium', 'High')),

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CHECK (status = 'Saved' OR applied_date IS NOT NULL)
);

CREATE INDEX applications_owner_date_idx
  ON app_private.applications (
    user_id,
    applied_date DESC NULLS LAST,
    id DESC
  );

CREATE INDEX applications_owner_status_idx
  ON app_private.applications (user_id, status);


-- Authentication sessions

CREATE TABLE app_private.auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL
    REFERENCES app_private.users(id) ON DELETE CASCADE,

  refresh_token_hash bytea NOT NULL UNIQUE
    CHECK (octet_length(refresh_token_hash) = 32),

  family_id uuid NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,

  replaced_by uuid
    REFERENCES app_private.auth_sessions(id) ON DELETE SET NULL,

  last_used_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX auth_sessions_active_family_idx
  ON app_private.auth_sessions (family_id)
  WHERE revoked_at IS NULL;

CREATE INDEX auth_sessions_family_idx
  ON app_private.auth_sessions (family_id);

CREATE INDEX auth_sessions_expiry_idx
  ON app_private.auth_sessions (expires_at);

CREATE INDEX auth_sessions_user_idx
  ON app_private.auth_sessions (user_id);


-- Restrict public access

REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA app_private FROM PUBLIC;


-- Runtime permissions

GRANT USAGE ON SCHEMA app_private TO shortlist_runtime;

GRANT
  SELECT (id, name, email, password_hash),
  INSERT (name, email, password_hash)
ON app_private.users TO shortlist_runtime;

GRANT SELECT, DELETE
ON app_private.applications TO shortlist_runtime;

GRANT INSERT (
  user_id,
  company,
  job_role,
  status,
  applied_date,
  notes,
  job_url,
  source,
  location,
  priority
)
ON app_private.applications TO shortlist_runtime;

GRANT UPDATE (
  company,
  job_role,
  status,
  applied_date,
  notes,
  job_url,
  source,
  location,
  priority,
  updated_at
)
ON app_private.applications TO shortlist_runtime;


-- Prevent direct access through Supabase API roles

DO $$
DECLARE
  web_role name;
BEGIN
  FOR web_role IN
    SELECT rolname
    FROM pg_roles
    WHERE rolname IN ('anon', 'authenticated', 'service_role')
  LOOP
    EXECUTE format(
      'REVOKE ALL ON SCHEMA app_private FROM %I',
      web_role
    );

    EXECUTE format(
      'REVOKE ALL ON ALL TABLES IN SCHEMA app_private FROM %I',
      web_role
    );
  END LOOP;
END;
$$;
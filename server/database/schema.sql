-- Legacy schema used for database migration and upgrade testing.

BEGIN;

CREATE TABLE public.users (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name varchar(120) NOT NULL CHECK (length(btrim(name)) > 0),
  email varchar(254) NOT NULL UNIQUE
    CHECK (length(email) > 0 AND email = lower(btrim(email))),
  password_hash text NOT NULL CHECK (length(password_hash) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.applications (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,

  company varchar(160) NOT NULL CHECK (length(btrim(company)) > 0),
  role varchar(160) NOT NULL CHECK (length(btrim(role)) > 0),

  status text NOT NULL DEFAULT 'Saved'
    CHECK (status IN (
      'Saved',
      'Applied',
      'Interview',
      'Offered',
      'Rejected'
    )),

  applied_date date,
  notes varchar(4000) NOT NULL CHECK (length(btrim(notes)) > 0),
  job_url varchar(2048),

  source text CHECK (source IN (
    'LinkedIn',
    'Naukri',
    'Indeed',
    'Referral',
    'Company website',
    'Other'
  )),

  location varchar(200),
  priority text CHECK (priority IN ('Low', 'Medium', 'High')),

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CHECK (status = 'Saved' OR applied_date IS NOT NULL)
);

CREATE INDEX applications_owner_date_idx
  ON public.applications (
    user_id,
    applied_date DESC NULLS LAST,
    id DESC
  );

CREATE INDEX applications_owner_status_idx
  ON public.applications (user_id, status);

COMMIT;
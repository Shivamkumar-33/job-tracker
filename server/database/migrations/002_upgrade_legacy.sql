DO $$
DECLARE
  web_role name;
BEGIN
  IF to_regclass('public.users') IS NULL
    AND to_regclass('public.applications') IS NULL
  THEN
    RETURN;
  END IF;

  IF to_regclass('public.users') IS NULL
    OR to_regclass('public.applications') IS NULL
  THEN
    RAISE EXCEPTION 'Expected both legacy tables before migrating Shortlist';
  END IF;

  LOCK TABLE public.users, public.applications
    IN ACCESS EXCLUSIVE MODE;

  -- Map legacy integer IDs to UUIDs.
  CREATE TEMP TABLE legacy_user_ids (
    legacy_id integer PRIMARY KEY,
    id uuid NOT NULL UNIQUE
  ) ON COMMIT DROP;

  INSERT INTO pg_temp.legacy_user_ids (legacy_id, id)
  SELECT id, gen_random_uuid()
  FROM public.users;

  -- Migrate existing users.
  INSERT INTO app_private.users (
    id,
    name,
    email,
    password_hash,
    created_at,
    updated_at
  )
  SELECT
    m.id,
    u.name,
    u.email,
    u.password_hash,
    u.created_at,
    u.created_at
  FROM public.users AS u
  JOIN pg_temp.legacy_user_ids AS m
    ON m.legacy_id = u.id;

  -- Migrate applications while preserving ownership.
  INSERT INTO app_private.applications (
    user_id,
    company,
    job_role,
    status,
    applied_date,
    notes,
    job_url,
    source,
    location,
    priority,
    created_at,
    updated_at
  )
  SELECT
    m.id,
    a.company,
    a.role,
    a.status,
    a.applied_date,
    a.notes,
    a.job_url,
    a.source,
    a.location,
    a.priority,
    a.created_at,
    a.updated_at
  FROM public.applications AS a
  LEFT JOIN pg_temp.legacy_user_ids AS m
    ON m.legacy_id = a.user_id;

  -- Archive the legacy tables.
  CREATE SCHEMA app_private_legacy;

  REVOKE ALL ON SCHEMA app_private_legacy
    FROM PUBLIC, shortlist_runtime;

  ALTER TABLE public.applications
    SET SCHEMA app_private_legacy;

  ALTER TABLE public.users
    SET SCHEMA app_private_legacy;

  REVOKE ALL ON ALL TABLES IN SCHEMA app_private_legacy
    FROM PUBLIC, shortlist_runtime;

  REVOKE ALL ON ALL SEQUENCES IN SCHEMA app_private_legacy
    FROM PUBLIC, shortlist_runtime;

  -- Restrict Supabase API roles from accessing archived data.
  FOR web_role IN
    SELECT rolname
    FROM pg_roles
    WHERE rolname IN ('anon', 'authenticated', 'service_role')
  LOOP
    EXECUTE format(
      'REVOKE ALL ON SCHEMA app_private_legacy FROM %I',
      web_role
    );

    EXECUTE format(
      'REVOKE ALL ON ALL TABLES IN SCHEMA app_private_legacy FROM %I',
      web_role
    );

    EXECUTE format(
      'REVOKE ALL ON ALL SEQUENCES IN SCHEMA app_private_legacy FROM %I',
      web_role
    );
  END LOOP;
END;
$$;
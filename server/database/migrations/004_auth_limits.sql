CREATE TABLE app_private.auth_limits (
  bucket text PRIMARY KEY,
  hits integer NOT NULL CHECK (hits >= 0),
  expires_at timestamptz NOT NULL
);

CREATE INDEX auth_limits_expiry_idx
  ON app_private.auth_limits (expires_at);

REVOKE ALL ON app_private.auth_limits FROM PUBLIC;

GRANT
  SELECT,
  INSERT,
  UPDATE (hits),
  DELETE
ON app_private.auth_limits TO shortlist_runtime;
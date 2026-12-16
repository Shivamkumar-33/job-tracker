-- Legacy rows contain hashes of access JWTs and have no refresh credential.
DELETE FROM app_private.auth_sessions;

CREATE TABLE app_private.used_refresh_tokens (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  session_id uuid NOT NULL REFERENCES app_private.auth_sessions(id) ON DELETE CASCADE,
  used_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX used_refresh_session_idx ON app_private.used_refresh_tokens(session_id);
GRANT INSERT (id), SELECT (id, last_used_at), UPDATE (last_used_at, refresh_token_hash)
  ON app_private.auth_sessions TO shortlist_runtime;
GRANT SELECT (token_hash, session_id, used_at), INSERT (token_hash, session_id)
  ON app_private.used_refresh_tokens TO shortlist_runtime;

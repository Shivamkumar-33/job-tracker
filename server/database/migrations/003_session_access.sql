GRANT
  SELECT (user_id, refresh_token_hash, expires_at),
  INSERT (user_id, refresh_token_hash, family_id, expires_at),
  DELETE
ON app_private.auth_sessions TO shortlist_runtime;
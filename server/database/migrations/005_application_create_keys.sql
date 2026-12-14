CREATE TABLE app_private.application_create_keys (
  user_id uuid NOT NULL
    REFERENCES app_private.users(id) ON DELETE CASCADE,

  request_key varchar(128) NOT NULL
    CHECK (request_key ~ '^[a-zA-Z0-9_-]{1,128}$'),

  request_hash text NOT NULL
    CHECK (request_hash ~ '^[a-f0-9]{64}$'),

  application_id uuid
    REFERENCES app_private.applications(id) ON DELETE SET NULL,

  PRIMARY KEY (user_id, request_key)
);

CREATE INDEX application_create_keys_application_idx
  ON app_private.application_create_keys (application_id);

REVOKE ALL ON app_private.application_create_keys FROM PUBLIC;

GRANT
  SELECT,
  INSERT,
  UPDATE (application_id)
ON app_private.application_create_keys TO shortlist_runtime;
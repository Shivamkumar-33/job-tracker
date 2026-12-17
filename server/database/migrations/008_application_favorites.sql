ALTER TABLE app_private.applications
  ADD COLUMN is_favorite boolean NOT NULL DEFAULT false;

CREATE INDEX applications_owner_favorites_date_idx
  ON app_private.applications (user_id, applied_date DESC NULLS LAST, created_at DESC, id DESC)
  WHERE is_favorite;

GRANT UPDATE (is_favorite) ON app_private.applications TO shortlist_runtime;

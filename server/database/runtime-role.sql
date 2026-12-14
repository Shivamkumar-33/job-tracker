-- Run once using a database role with CREATEROLE privileges.
-- Configure the runtime password separately.

CREATE ROLE shortlist_runtime
  WITH LOGIN
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOINHERIT
  NOREPLICATION
  NOBYPASSRLS;
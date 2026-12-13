-- Run once with a role allowed to create roles. Set its password separately.
CREATE ROLE shortlist_runtime
  LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;

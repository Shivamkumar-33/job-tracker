ALTER TABLE app_private.applications
  ADD COLUMN job_type text CHECK (job_type IN (
    'Full-time', 'Part-time', 'Contract', 'Internship',
    'Temporary', 'Freelance', 'Other'
  )),
  ADD COLUMN work_mode text CHECK (work_mode IN (
    'On-site', 'Hybrid', 'Remote'
  ));

GRANT INSERT (job_type, work_mode), UPDATE (job_type, work_mode)
  ON app_private.applications TO shortlist_runtime;

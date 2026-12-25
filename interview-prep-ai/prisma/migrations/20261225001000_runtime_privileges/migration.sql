BEGIN;
REVOKE DELETE ON app_private.users, app_private.interviews, app_private.questions,
  app_private.answers, app_private.evaluations, app_private.ai_operations,
  app_private.ai_cache, app_private.ai_usage FROM interview_runtime;
REVOKE UPDATE ON app_private.questions FROM interview_runtime;
REVOKE ALL PRIVILEGES ON app_private.bookmarks FROM interview_runtime;
COMMIT;

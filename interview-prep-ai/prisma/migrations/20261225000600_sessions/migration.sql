ALTER TYPE app_private.interview_status ADD VALUE 'CREATED';
ALTER TYPE app_private.interview_status ADD VALUE 'SUBMITTED';
ALTER TYPE app_private.interview_status ADD VALUE 'EVALUATING';
ALTER TYPE app_private.interview_status ADD VALUE 'FAILED';
ALTER TABLE app_private.answers ADD COLUMN revision integer NOT NULL DEFAULT 0;

ALTER TABLE app_private.evaluations
  ADD COLUMN rubric_version text,
  ADD COLUMN criteria jsonb,
  ADD COLUMN weaknesses text[] NOT NULL DEFAULT '{}',
  ADD COLUMN practice_topics text[] NOT NULL DEFAULT '{}';

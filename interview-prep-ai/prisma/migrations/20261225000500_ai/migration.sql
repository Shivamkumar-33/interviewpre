BEGIN;
CREATE TABLE app_private.ai_operations (
 key text PRIMARY KEY, "interviewId" uuid NOT NULL REFERENCES app_private.interviews(id) ON DELETE CASCADE,
 task text NOT NULL, state text NOT NULL CHECK (state IN ('pending','processing','completed','failed')),
 lease timestamptz(3) NOT NULL, attempt int NOT NULL DEFAULT 0, "createdAt" timestamptz(3) NOT NULL DEFAULT now()
);
CREATE INDEX "ai_operations_interviewId_idx" ON app_private.ai_operations ("interviewId");
CREATE INDEX ai_operations_state_lease_idx ON app_private.ai_operations (state,lease);
CREATE TABLE app_private.ai_cache (key text PRIMARY KEY, items jsonb NOT NULL, expires timestamptz(3) NOT NULL);
CREATE INDEX ai_cache_expires_idx ON app_private.ai_cache (expires);
CREATE TABLE app_private.ai_usage (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, task text NOT NULL,
 model text NOT NULL, status text NOT NULL, reserved integer NOT NULL CHECK (reserved >= 0),
 input integer, output integer, latency integer, "createdAt" timestamptz(3) NOT NULL DEFAULT now()
);
CREATE INDEX "ai_usage_createdAt_idx" ON app_private.ai_usage ("createdAt");
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['ai_operations','ai_cache','ai_usage'] LOOP
  EXECUTE format('ALTER TABLE app_private.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('REVOKE ALL ON app_private.%I FROM PUBLIC',t);
  EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON app_private.%I TO interview_runtime',t);
  EXECUTE format('CREATE POLICY runtime_access ON app_private.%I FOR ALL TO interview_runtime USING (true) WITH CHECK (true)',t);
 END LOOP;
END $$;
COMMIT;

BEGIN;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "app_private";

-- CreateEnum
CREATE TYPE "app_private"."experience_level" AS ENUM ('FRESHER', 'JUNIOR', 'MID_LEVEL', 'SENIOR');

-- CreateEnum
CREATE TYPE "app_private"."interview_type" AS ENUM ('TECHNICAL', 'BEHAVIORAL', 'MIXED');

-- CreateEnum
CREATE TYPE "app_private"."difficulty" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- CreateEnum
CREATE TYPE "app_private"."interview_status" AS ENUM ('PENDING', 'IN_PROGRESS', 'PAUSED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "app_private"."question_type" AS ENUM ('PRIMARY', 'FOLLOW_UP');

-- CreateEnum
CREATE TYPE "app_private"."answer_status" AS ENUM ('DRAFT', 'SUBMITTED', 'SKIPPED');

-- CreateTable
CREATE TABLE "app_private"."users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_private"."interviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "job_role" TEXT NOT NULL,
    "technical_skills" TEXT[],
    "experience_level" "app_private"."experience_level" NOT NULL,
    "interview_type" "app_private"."interview_type" NOT NULL,
    "difficulty" "app_private"."difficulty" NOT NULL,
    "question_count" INTEGER NOT NULL,
    "status" "app_private"."interview_status" NOT NULL DEFAULT 'PENDING',
    "final_score" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "interviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_private"."questions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "interview_id" UUID NOT NULL,
    "parent_question_id" UUID,
    "parent_position" INTEGER,
    "content" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "difficulty" "app_private"."difficulty" NOT NULL,
    "type" "app_private"."question_type" NOT NULL DEFAULT 'PRIMARY',
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_private"."answers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "question_id" UUID NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "status" "app_private"."answer_status" NOT NULL DEFAULT 'DRAFT',
    "submitted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_private"."evaluations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "answer_id" UUID NOT NULL,
    "accuracy_score" INTEGER NOT NULL,
    "completeness_score" INTEGER NOT NULL,
    "clarity_score" INTEGER NOT NULL,
    "relevance_score" INTEGER NOT NULL,
    "overall_score" INTEGER NOT NULL,
    "strengths" TEXT[],
    "improvement_suggestions" TEXT[],
    "missing_concepts" TEXT[],
    "sample_answer" TEXT NOT NULL,
    "ai_model" TEXT NOT NULL,
    "prompt_version" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_private"."bookmarks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "interview_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bookmarks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "app_private"."users"("email");

-- CreateIndex
CREATE INDEX "interviews_user_id_created_at_idx" ON "app_private"."interviews"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "interviews_user_id_status_idx" ON "app_private"."interviews"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "interviews_id_user_id_key" ON "app_private"."interviews"("id", "user_id");

-- CreateIndex
CREATE INDEX "questions_parent_question_id_interview_id_parent_position_idx" ON "app_private"."questions"("parent_question_id", "interview_id", "parent_position");

-- CreateIndex
CREATE UNIQUE INDEX "questions_interview_id_position_key" ON "app_private"."questions"("interview_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "questions_id_interview_id_key" ON "app_private"."questions"("id", "interview_id");

-- CreateIndex
CREATE UNIQUE INDEX "questions_id_interview_id_position_key" ON "app_private"."questions"("id", "interview_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "answers_question_id_key" ON "app_private"."answers"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "evaluations_answer_id_key" ON "app_private"."evaluations"("answer_id");

-- CreateIndex
CREATE INDEX "bookmarks_user_id_created_at_idx" ON "app_private"."bookmarks"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "bookmarks_question_id_interview_id_idx" ON "app_private"."bookmarks"("question_id", "interview_id");

-- CreateIndex
CREATE INDEX "bookmarks_interview_id_user_id_idx" ON "app_private"."bookmarks"("interview_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "bookmarks_user_id_question_id_key" ON "app_private"."bookmarks"("user_id", "question_id");

-- AddForeignKey
ALTER TABLE "app_private"."interviews" ADD CONSTRAINT "interviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_private"."users"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "app_private"."questions" ADD CONSTRAINT "questions_interview_id_fkey" FOREIGN KEY ("interview_id") REFERENCES "app_private"."interviews"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "app_private"."questions" ADD CONSTRAINT "questions_parent_question_id_interview_id_parent_position_fkey" FOREIGN KEY ("parent_question_id", "interview_id", "parent_position") REFERENCES "app_private"."questions"("id", "interview_id", "position") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "app_private"."answers" ADD CONSTRAINT "answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "app_private"."questions"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "app_private"."evaluations" ADD CONSTRAINT "evaluations_answer_id_fkey" FOREIGN KEY ("answer_id") REFERENCES "app_private"."answers"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "app_private"."bookmarks" ADD CONSTRAINT "bookmarks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "app_private"."users"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "app_private"."bookmarks" ADD CONSTRAINT "bookmarks_question_id_interview_id_fkey" FOREIGN KEY ("question_id", "interview_id") REFERENCES "app_private"."questions"("id", "interview_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "app_private"."bookmarks" ADD CONSTRAINT "bookmarks_interview_id_user_id_fkey" FOREIGN KEY ("interview_id", "user_id") REFERENCES "app_private"."interviews"("id", "user_id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- PostgreSQL checks that Prisma cannot express in the schema.
ALTER TABLE app_private.users
    ADD CONSTRAINT users_email_normalized_check CHECK (email <> '' AND email = lower(btrim(email))),
    ADD CONSTRAINT users_password_hash_check CHECK (
        password_hash ~ '^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$'
        OR password_hash ~ '^\$argon2id\$v=19\$m=[0-9]+,t=[0-9]+,p=[0-9]+\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$'
    );

ALTER TABLE app_private.interviews
    ADD CONSTRAINT interviews_question_count_check CHECK (question_count IN (5, 10, 15)),
    ADD CONSTRAINT interviews_final_score_check CHECK (final_score BETWEEN 0 AND 100),
    ADD CONSTRAINT interviews_skills_check CHECK (technical_skills IS NOT NULL);

ALTER TABLE app_private.questions
    ADD CONSTRAINT questions_position_check CHECK (position > 0),
    ADD CONSTRAINT questions_parent_check CHECK (
        (type = 'PRIMARY' AND parent_question_id IS NULL AND parent_position IS NULL)
        OR (type = 'FOLLOW_UP' AND parent_question_id IS NOT NULL AND parent_position IS NOT NULL
            AND parent_question_id <> id AND parent_position < position)
    );

ALTER TABLE app_private.evaluations
    ADD CONSTRAINT evaluations_scores_check CHECK (
        accuracy_score BETWEEN 0 AND 100 AND completeness_score BETWEEN 0 AND 100
        AND clarity_score BETWEEN 0 AND 100 AND relevance_score BETWEEN 0 AND 100
        AND overall_score BETWEEN 0 AND 100
    ),
    ADD CONSTRAINT evaluations_arrays_check CHECK (
        strengths IS NOT NULL AND improvement_suggestions IS NOT NULL AND missing_concepts IS NOT NULL
    );

-- The operator provisions interview_runtime before migrating. Restrict API roles
-- and the migration-history table, including on projects with default grants.
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, interview_runtime;
REVOKE ALL ON ALL TABLES IN SCHEMA app_private FROM PUBLIC, interview_runtime;
GRANT USAGE ON SCHEMA app_private TO interview_runtime;

DO $$
DECLARE
    api_role text;
    table_name text;
BEGIN
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
            EXECUTE format('REVOKE ALL ON SCHEMA app_private FROM %I', api_role);
            EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA app_private FROM %I', api_role);
        END IF;
    END LOOP;

    FOREACH table_name IN ARRAY ARRAY['users', 'interviews', 'questions', 'answers', 'evaluations', 'bookmarks'] LOOP
        EXECUTE format('ALTER TABLE app_private.%I ENABLE ROW LEVEL SECURITY', table_name);
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON app_private.%I TO interview_runtime', table_name);
        EXECUTE format('CREATE POLICY runtime_access ON app_private.%I TO interview_runtime USING (true) WITH CHECK (true)', table_name);
    END LOOP;
END $$;

COMMIT;

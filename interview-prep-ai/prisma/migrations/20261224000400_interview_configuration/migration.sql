BEGIN;
SET LOCAL lock_timeout = '5s';
-- CreateEnum
CREATE TYPE "app_private"."QuestionSource" AS ENUM ('AI_GENERATED', 'CURATED');

-- CreateEnum
CREATE TYPE "app_private"."InterviewMode" AS ENUM ('TECHNICAL', 'DEBUGGING');

-- CreateEnum
CREATE TYPE "app_private"."SessionMode" AS ENUM ('PRACTICE', 'MOCK_INTERVIEW');

-- CreateEnum
CREATE TYPE "app_private"."QuestionFormat" AS ENUM ('MCQ', 'DESCRIPTIVE', 'OUTPUT_PREDICTION', 'PSEUDOCODE_FIX', 'CODE_COMPLETION', 'CODE_DEBUGGING');

-- CreateEnum
CREATE TYPE "app_private"."AnswerMode" AS ENUM ('OPTION', 'TEXT', 'VOICE', 'CODE');

-- DropIndex
DROP INDEX "app_private"."answers_question_id_key";

-- AlterTable
ALTER TABLE "app_private"."interviews" ADD COLUMN     "answerModes" "app_private"."AnswerMode"[] DEFAULT ARRAY[]::"app_private"."AnswerMode"[],
ADD COLUMN     "deadline" TIMESTAMPTZ(3),
ADD COLUMN     "duration" INTEGER,
ADD COLUMN     "fingerprint" TEXT,
ADD COLUMN     "formats" "app_private"."QuestionFormat"[] DEFAULT ARRAY[]::"app_private"."QuestionFormat"[],
ADD COLUMN     "mode" "app_private"."InterviewMode",
ADD COLUMN     "requestKey" UUID,
ADD COLUMN     "sessionMode" "app_private"."SessionMode",
ADD COLUMN     "source" "app_private"."QuestionSource",
ADD COLUMN     "startedAt" TIMESTAMPTZ(3),
ADD COLUMN     "title" TEXT,
ADD COLUMN     "topic" TEXT,
ALTER COLUMN "job_role" DROP NOT NULL,
ALTER COLUMN "experience_level" DROP NOT NULL,
ALTER COLUMN "interview_type" DROP NOT NULL;

-- AlterTable
ALTER TABLE "app_private"."questions" ADD COLUMN     "bankId" UUID,
ADD COLUMN     "code" TEXT,
ADD COLUMN     "correctAnswer" JSONB,
ADD COLUMN     "explanation" TEXT,
ADD COLUMN     "format" "app_private"."QuestionFormat",
ADD COLUMN     "language" TEXT,
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "options" JSONB,
ADD COLUMN     "referenceAnswer" TEXT,
ADD COLUMN     "source" "app_private"."QuestionSource";

-- AlterTable
ALTER TABLE "app_private"."answers" ADD COLUMN     "attempt" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "mode" "app_private"."AnswerMode",
ADD COLUMN     "optionId" TEXT;

-- CreateTable
CREATE TABLE "app_private"."question_bank_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "format" "app_private"."QuestionFormat" NOT NULL,
    "mode" "app_private"."InterviewMode" NOT NULL,
    "topic" TEXT NOT NULL,
    "difficulty" "app_private"."difficulty" NOT NULL,
    "content" TEXT NOT NULL,
    "code" TEXT,
    "language" TEXT,
    "options" JSONB,
    "correctAnswer" JSONB,
    "referenceAnswer" TEXT,
    "explanation" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "authorId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "question_bank_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "question_bank_items_published_mode_topic_difficulty_format_idx" ON "app_private"."question_bank_items"("published", "mode", "topic", "difficulty", "format");

-- CreateIndex
CREATE UNIQUE INDEX "interviews_user_id_requestKey_key" ON "app_private"."interviews"("user_id", "requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "answers_question_id_attempt_key" ON "app_private"."answers"("question_id", "attempt");

-- AddForeignKey
ALTER TABLE "app_private"."questions" ADD CONSTRAINT "questions_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "app_private"."question_bank_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_private"."question_bank_items" ADD CONSTRAINT "question_bank_items_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "app_private"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE app_private.interviews DROP CONSTRAINT interviews_question_count_check,
  ADD CHECK (question_count IN (5,10,15,20)),
  ADD CHECK (status <> 'DRAFT' OR (source IS NOT NULL AND mode IS NOT NULL AND "sessionMode" IS NOT NULL AND title IS NOT NULL AND topic IS NOT NULL AND formats IS NOT NULL AND "answerModes" IS NOT NULL AND cardinality(formats)>0 AND cardinality("answerModes")>0 AND deadline IS NULL AND "startedAt" IS NULL AND completed_at IS NULL)),
  ADD CHECK ("sessionMode" IS NULL OR ("sessionMode"='PRACTICE' AND duration IS NULL AND deadline IS NULL) OR ("sessionMode"='MOCK_INTERVIEW' AND duration IS NOT NULL AND duration IN (15,30,45,60)));
ALTER TABLE app_private.answers ADD CHECK (attempt > 0);
ALTER TABLE app_private.question_bank_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.question_bank_items FROM PUBLIC, interview_runtime;
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON app_private.question_bank_items FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
GRANT SELECT ON app_private.question_bank_items TO interview_runtime;
CREATE POLICY published_items ON app_private.question_bank_items FOR SELECT TO interview_runtime USING (published);
COMMIT;

-- Run only against an isolated development/test database as its migration owner.
\set ON_ERROR_STOP on
BEGIN;
SET LOCAL ROLE interview_runtime;

DO $$
DECLARE
    owner_id uuid;
    other_id uuid;
    interview_id uuid;
    other_interview_id uuid;
    question_id uuid;
    follow_up_id uuid;
    answer_id uuid;
    evaluation_id uuid;
    bookmark_id uuid;
    score_column text;
    fixture_hash text := '$2b$12$' || repeat('a', 53);
BEGIN
    INSERT INTO app_private.users (name, email, password_hash, updated_at)
        VALUES ('Owner', 'phase1-owner@example.test', fixture_hash, now()) RETURNING id INTO owner_id;
    INSERT INTO app_private.users (name, email, password_hash, updated_at)
        VALUES ('Other', 'phase1-other@example.test', fixture_hash, now()) RETURNING id INTO other_id;

    BEGIN
        INSERT INTO app_private.users (name, email, password_hash, updated_at)
            VALUES ('Duplicate', 'phase1-owner@example.test', fixture_hash, now());
        RAISE EXCEPTION 'Duplicate email accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        UPDATE app_private.users SET email = ' Unnormalized@example.test ' WHERE id = owner_id;
        RAISE EXCEPTION 'Unnormalized email accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE app_private.users SET password_hash = 'plaintext' WHERE id = owner_id;
        RAISE EXCEPTION 'Plaintext password accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    INSERT INTO app_private.interviews (user_id, job_role, technical_skills, experience_level, interview_type, difficulty, question_count, updated_at)
        VALUES (owner_id, 'Developer', ARRAY['SQL'], 'JUNIOR', 'TECHNICAL', 'MEDIUM', 5, now()) RETURNING id INTO interview_id;
    INSERT INTO app_private.interviews (user_id, job_role, technical_skills, experience_level, interview_type, difficulty, question_count, updated_at)
        VALUES (other_id, 'Developer', ARRAY['SQL'], 'JUNIOR', 'TECHNICAL', 'MEDIUM', 10, now()) RETURNING id INTO other_interview_id;

    BEGIN
        UPDATE app_private.interviews SET question_count = 6 WHERE id = interview_id;
        RAISE EXCEPTION 'Invalid question count accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE app_private.interviews SET final_score = 101 WHERE id = interview_id;
        RAISE EXCEPTION 'Invalid final score accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE app_private.interviews SET user_id = gen_random_uuid() WHERE id = interview_id;
        RAISE EXCEPTION 'Missing user accepted';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;

    INSERT INTO app_private.questions (interview_id, content, topic, difficulty, position)
        VALUES (interview_id, 'Question', 'SQL', 'EASY', 1) RETURNING id INTO question_id;
    INSERT INTO app_private.questions (interview_id, parent_question_id, parent_position, content, topic, difficulty, type, position)
        VALUES (interview_id, question_id, 1, 'Follow-up', 'SQL', 'EASY', 'FOLLOW_UP', 2) RETURNING id INTO follow_up_id;

    BEGIN
        INSERT INTO app_private.questions (interview_id, content, topic, difficulty, position)
            VALUES (interview_id, 'Duplicate', 'SQL', 'EASY', 1);
        RAISE EXCEPTION 'Duplicate position accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO app_private.questions (interview_id, parent_question_id, parent_position, content, topic, difficulty, type, position)
            VALUES (other_interview_id, question_id, 1, 'Cross-interview', 'SQL', 'EASY', 'FOLLOW_UP', 2);
        RAISE EXCEPTION 'Cross-interview parent accepted';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    BEGIN
        UPDATE app_private.questions SET type = 'FOLLOW_UP', parent_question_id = follow_up_id, parent_position = 2 WHERE id = question_id;
        RAISE EXCEPTION 'Cyclic parent accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE app_private.questions SET parent_question_id = follow_up_id, parent_position = 1 WHERE id = follow_up_id;
        RAISE EXCEPTION 'Self parent accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE app_private.questions SET parent_position = NULL WHERE id = follow_up_id;
        RAISE EXCEPTION 'Partial parent reference accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;

    INSERT INTO app_private.answers (question_id, content, status, submitted_at, updated_at)
        VALUES (question_id, 'Answer', 'SUBMITTED', now(), now()) RETURNING id INTO answer_id;
    BEGIN
        INSERT INTO app_private.answers (question_id, updated_at) VALUES (question_id, now());
        RAISE EXCEPTION 'Duplicate answer accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    INSERT INTO app_private.evaluations (answer_id, accuracy_score, completeness_score, clarity_score, relevance_score, overall_score, strengths, improvement_suggestions, missing_concepts, sample_answer, ai_model, prompt_version)
        VALUES (answer_id, 100, 0, 50, 50, 50, ARRAY['Good'], ARRAY[]::text[], ARRAY[]::text[], 'Sample', 'test', 'v1') RETURNING id INTO evaluation_id;
    FOREACH score_column IN ARRAY ARRAY['accuracy_score', 'completeness_score', 'clarity_score', 'relevance_score', 'overall_score'] LOOP
        BEGIN
            EXECUTE format('UPDATE app_private.evaluations SET %I = -1 WHERE id = $1', score_column) USING evaluation_id;
            RAISE EXCEPTION 'Invalid score accepted in %', score_column;
        EXCEPTION WHEN check_violation THEN NULL;
        END;
    END LOOP;
    BEGIN
        INSERT INTO app_private.evaluations (answer_id, accuracy_score, completeness_score, clarity_score, relevance_score, overall_score, strengths, improvement_suggestions, missing_concepts, sample_answer, ai_model, prompt_version)
            VALUES (answer_id, 0, 0, 0, 0, 0, ARRAY[]::text[], ARRAY[]::text[], ARRAY[]::text[], 'Sample', 'test', 'v1');
        RAISE EXCEPTION 'Duplicate evaluation accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;

    INSERT INTO app_private.bookmarks (user_id, question_id, interview_id)
        VALUES (owner_id, question_id, interview_id) RETURNING id INTO bookmark_id;
    BEGIN
        INSERT INTO app_private.bookmarks (user_id, question_id, interview_id) VALUES (owner_id, question_id, interview_id);
        RAISE EXCEPTION 'Duplicate bookmark accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO app_private.bookmarks (user_id, question_id, interview_id) VALUES (other_id, question_id, interview_id);
        RAISE EXCEPTION 'Cross-owner bookmark accepted';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO app_private.bookmarks (user_id, question_id, interview_id) VALUES (other_id, question_id, other_interview_id);
        RAISE EXCEPTION 'Cross-interview bookmark accepted';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;

    DELETE FROM app_private.users WHERE id = owner_id;
    IF EXISTS (SELECT 1 FROM app_private.interviews i WHERE i.id = interview_id)
        OR EXISTS (SELECT 1 FROM app_private.questions q WHERE q.id IN (question_id, follow_up_id))
        OR EXISTS (SELECT 1 FROM app_private.answers a WHERE a.id = answer_id)
        OR EXISTS (SELECT 1 FROM app_private.evaluations e WHERE e.id = evaluation_id)
        OR EXISTS (SELECT 1 FROM app_private.bookmarks b WHERE b.id = bookmark_id)
        OR NOT EXISTS (SELECT 1 FROM app_private.interviews i WHERE i.id = other_interview_id) THEN
        RAISE EXCEPTION 'Cascade failed or affected unrelated owner';
    END IF;

    IF has_schema_privilege(current_user, 'app_private', 'CREATE')
        OR has_table_privilege(current_user, 'app_private.users', 'TRUNCATE')
        OR has_table_privilege(current_user, 'app_private._prisma_migrations', 'SELECT') THEN
        RAISE EXCEPTION 'Runtime has excessive privileges';
    END IF;
    RAISE NOTICE 'All integrity, ownership, cascade and runtime DML checks passed';
END $$;

RESET ROLE;
DO $$
DECLARE
    api_role text;
BEGIN
    IF (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'app_private' AND c.relkind = 'r' AND c.relrowsecurity) <> 6 THEN
        RAISE EXCEPTION 'RLS missing on application tables';
    END IF;
    FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
            IF has_schema_privilege(api_role, 'app_private', 'USAGE')
                OR has_table_privilege(api_role, 'app_private.users', 'SELECT') THEN
                RAISE EXCEPTION 'Data API role % has access', api_role;
            END IF;
        END IF;
    END LOOP;
    RAISE NOTICE 'RLS and Data API privilege checks passed';
END $$;
ROLLBACK;

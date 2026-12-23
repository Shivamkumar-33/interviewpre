BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE app_private.users IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
    IF EXISTS (SELECT FROM app_private.users) THEN
        RAISE EXCEPTION 'Legacy users exist. Stage and verify identity mapping before migrating.';
    END IF;
END $$;

ALTER TABLE app_private.users
    DROP COLUMN password_hash,
    ALTER COLUMN name DROP NOT NULL,
    ALTER COLUMN email DROP NOT NULL,
    ADD COLUMN clerk_id text NOT NULL UNIQUE,
    ADD COLUMN image_url text,
    ADD COLUMN profile_version bigint,
    ADD COLUMN deleted_at timestamptz(3),
    ADD CONSTRAINT users_clerk_profile_check CHECK (
        clerk_id <> '' AND (
            (deleted_at IS NULL AND email IS NOT NULL AND name IS NOT NULL AND profile_version IS NOT NULL)
            OR (deleted_at IS NOT NULL AND email IS NULL AND name IS NULL AND image_url IS NULL AND profile_version IS NULL)
        )
    );
COMMIT;

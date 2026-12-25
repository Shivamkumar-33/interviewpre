GRANT USAGE ON SCHEMA app_private TO interview_bank_admin;
GRANT SELECT, INSERT, UPDATE ON app_private.question_bank_items TO interview_bank_admin;
CREATE POLICY bank_admin_read ON app_private.question_bank_items FOR SELECT TO interview_bank_admin USING (true);
CREATE POLICY bank_admin_insert ON app_private.question_bank_items FOR INSERT TO interview_bank_admin WITH CHECK (true);
CREATE POLICY bank_admin_update ON app_private.question_bank_items FOR UPDATE TO interview_bank_admin USING (true) WITH CHECK (true);

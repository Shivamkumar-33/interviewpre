# Calibr

Run `npm run dev` after development setup, then open http://localhost:3000. The landing page includes a four-step interview demonstration and a persistent Carbon/Chalk theme. Preview answers and scores are examples. Use Sign in to access the private dashboard with account settings, owner-scoped interview metrics, recent sessions and topic activity. Practice modules have protected informational pages until their respective features are implemented.

The workspace uses the Carbon & Acid Lime design system, a collapsible desktop sidebar, mobile navigation, and shared Tailwind UI components. Use `npm run lint`, `npm run typecheck` and `npm run build` to check changes.

## Database foundation

Calibr uses PostgreSQL (Supabase) and Prisma ORM 7. The core tables in the
`app_private` schema store users, interviews, questions, answers, evaluations and
bookmarks. The migration enforces normalized unique emails, question counts,
score ranges, ordered follow-ups and bookmark ownership. Deleting an interview
removes its dependent questions, answers, evaluations and bookmarks.

### Development setup

1. Run `npm ci` and copy `.env.example` to `.env`. Use a dedicated development
   Supabase project (or local PostgreSQL database).
2. As the database administrator, provision the restricted role before running
   the migration. Run the following once per PostgreSQL cluster, with a strong
   password supplied through your database administration interface.

   ```sql
   CREATE ROLE interview_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
     NOREPLICATION NOBYPASSRLS;
   CREATE ROLE interview_bank_admin LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
     NOREPLICATION NOBYPASSRLS;
   ```

   Set the role's password securely (for example, `\password interview_runtime`
   in an interactive `psql` session). The migration grants the role schema usage
   and application table DML access. The role must also exist on any separate
   shadow database cluster. Use a migration owner with permission to create and
   manage the private schema and grant these privileges.
3. Configure `DATABASE_URL` with the restricted login and Supabase transaction
   pooler, `DIRECT_URL` with the migration owner and direct connection (or
   session pooler if IPv4 is required), and optionally `SHADOW_DATABASE_URL`
   with a separate, disposable development database. All remote database URLs
   require `sslmode=verify-full` and a trusted CA path in `sslrootcert`.
   Use the same TLS settings with the optional bank-admin login. Local loopback
   development accepts a URL without TLS parameters. Keep credentials outside Git.
4. Inspect any existing private schema and migration history before applying
   migrations. Once the database is confirmed safe to migrate, run

   ```bash
   npm run db:validate
   npm run db:migrate:deploy
   npm run db:status
   npm run db:generate
   ```

   For future schema changes, use `npm run db:migrate:dev -- --create-only` on
   the development database, review the generated SQL, then deploy the reviewed
   migration. Never use Prisma reset on a database containing records.
5. In Supabase, keep `app_private` out of exposed Data API schemas. Disable the
   Data API if this project uses only Prisma. The migration enables RLS and
   admits the restricted server role. Future authenticated server operations
   must scope queries to the authenticated user's ID; the shared role does not
   represent individual users. Clerk manages application passwords and sessions.

Prisma Client is generated into `src/generated/prisma` before development and
production builds. `src/lib/db.ts` uses the pooled runtime connection exclusively.
Keep the migration URL out of the deployed application environment. Run
`npm run db:generate`, `npm run typecheck`, `npm run lint` and `npm run build` to
verify changes. Production schema deployment is a separate migration step.

The npm overrides pin patched `effect` and `mysql2` transitive dependencies
while retaining Prisma 7. Recheck the overrides when updating Prisma.

Run `npm run db:test` from the project root to verify effective runtime permissions and exercise constraint and cascade fixtures with the disposable database owner. Both transactions roll back. The migration ledger is in `public`. Use the verified TLS parameters in `.env.example` with the bundled public Supabase CA.

## Clerk account setup

1. Create a Clerk development instance. Enable email and password, require verification of the primary email, enable password recovery and the Google connection. Configure the session lifetime, profile editing and self-service deletion for this instance.
2. Set the Clerk keys and routes listed in .env.example. Set APP_ORIGIN to the exact application origin, including the development port. Keep the signing secret and server secret in the server environment. Configure the publishable key before building the client. Use separate production credentials, Google OAuth credentials and authorized origins.
3. In Clerk, subscribe an HTTPS endpoint at /api/webhooks/clerk to user.created, user.updated and user.deleted. Set that endpoint's signing secret. For local delivery use a development HTTPS endpoint forwarding to the local app. Apply a deployment-level rate limit to the webhook with enough burst capacity for provider retries; monitor rejected deliveries and retryable 503 responses.
4. Review the Clerk identity migration and verify a recovery point before applying it to the intended database. It locks the users table and aborts when legacy users exist. For a populated target, first introduce nullable Clerk linkage, verify control of both identities, and backfill by internal UUID before retiring legacy credentials. Email alone cannot establish ownership.
5. Use /register and /login for account access and /dashboard for the profile menu and sign-out. Account routes require Clerk configuration. The public landing page remains available independently.

Server reads resolve the Clerk session to the internal user UUID. Scope every future resource query by that UUID. Profile reconciliation requests the current verified primary email from Clerk, so provider outages can temporarily prevent access. Signed deletion clears the local name, email and image while retaining the Clerk ID, UUID and linked interview data. The terminal row blocks later deliveries from restoring that identity. Review separate data-erasure requests against this retention policy. Account recovery, delivery and OAuth acceptance checks require a development Clerk instance and disposable accounts.

After building, run `node --test prisma/tests/clerk.mjs` with owner and runtime test URLs set for the same migrated disposable loopback database. This test exercises signed HTTP deliveries using a local simulated Clerk API and temporary identities. It does not contact a live Clerk instance.

## Shared interview sessions

Open `/interviews/new` to configure either interview mode. Save a draft, open it and start the session. The workspace restores saved answers on refresh. Save draft explicitly before leaving a question.

Authenticated JSON writes require the application Origin. POST /api/interviews accepts the configuration and a UUID Idempotency-Key, returning a prepared session (201, or 200 on replay). The configuration editor sends X-Interview-Draft: true to defer preparation. PATCH /api/interviews/:id edits an owned draft. A curated shortage returns 422. Retry a generation failure with the same creation key.

GET /api/interviews lists the latest 50 owned sessions. GET /api/interviews/:id returns configuration, progress, current question and saved answers. Completed sessions include feedback and scores. POST /api/interviews/:id/run takes a task field. Use start, next, complete, abandon, evaluate or retry without additional fields. For draft send id, revision and content; for skip send id and revision; for submit send an answers array of those answer objects. A new answer starts at revision zero. Conflicting writes return 409. For an adaptive follow-up send follow with the preceding question id.

Both modes use CREATED, IN_PROGRESS, SUBMITTED, EVALUATING and COMPLETED. An unfinished session can be abandoned. Failed evaluation can be retried. Curated preparation snapshots the full set. AI preparation snapshots one question and generates later positions on demand.

Apply the additive AI migration after reviewing it. Configure the four secrets
and model settings in .env.example. Set the budgets to account-specific values.
The sample values are application defaults. Request and token windows roll over
60 seconds and 24 hours. Interview starts use UTC calendar days. Schedule GET
/api/ai/worker with Authorization: Bearer <CRON_SECRET> to process one pending
batch per invocation. A failed job can be retried from the interview screen.
Keep the scheduler interval within your desired evaluation latency.

The public question cache expires after 24 hours. Increment the provider version
when changing prompts or validation. Private answers and evaluations stay in
their existing tables. Provider usage is reserved with a PostgreSQL transaction
lock and reconciled when token counts are available. The input estimate uses
UTF-8 bytes and overhead. It is an estimate, not a model tokenizer.

Run node --test prisma/tests/provider.mjs prisma/tests/interviews.mjs with
TEST_DATABASE_URL pointing at a disposable migrated loopback database.
Never place database files under .next, which the build clears.

Technical descriptive answers autosave after a pause. In voice-enabled sessions,
start browser dictation to request microphone access. Final text is editable.
Availability and processing vary by browser. The application stores text only.
For AI-generated descriptive sessions, Next question uses the previous answer's
technical rubric to generate a follow-up within the session and follow-up limits.
Detailed feedback and MCQ explanations appear after completion.

## Debugging Arena

Open `/debugging` to configure an Arena session. Predict the exact output, repair
pseudocode, complete missing logic, or correct a defect. The code editor loads
on demand and offers a plain-text alternative. Reset restores the question's
original snippet. Edits autosave after a pause. Use Save draft before leaving.

Output comparison preserves case and whitespace and treats CRLF and LF equally.
For editing questions, the configured reasoning model assesses the submitted
text against the intended behavior, reference solution, and rubric. Equivalent
solutions are allowed. These scores are model judgments. Submitted code is
never executed. Reference solutions and explanations appear after completion.

## Evaluation and analytics

MCQs and keyed output predictions score 100 or 0. Output comparison preserves case
and whitespace and normalizes CRLF to LF. Descriptive answers, including editable
voice transcripts, use correctness (40%), understanding (25%), completeness (20%),
clarity (10%) and examples (5%). Code and pseudocode use correctness (50%), edge
cases (20%), completeness (20%) and clarity (10%). The server rounds the weighted
average of validated 0-100 criterion scores. AI judgments may vary by model and
prompt. Code assessment is by inspection, and voice assessment depends on the text
submitted. Historical results retain their original scoring methodology.

The interview score averages scored submissions equally. Analytics uses completed
interviews only. Each scored interview contributes equally to the dashboard
average. Topic and format averages weight each scored submission equally. Skipped
and unevaluated answers contribute no score or denominator weight. All-skipped
interviews count as completed and have no score. Failed evaluations keep the
interview incomplete and can be retried. The worker reuses successfully saved
evaluations. Topic labels require five scores across two interviews. Below 60% is
weak and 80% or higher is strong. Smaller samples display their score and sample
size. Recommendations use weak topics and recurring persisted practice topics.


## Production deployment

Deploy the Next.js App Router application to Vercel using the repository build
command. Prisma Client generation runs before the build. Serve the app with
Clerk production keys, an exact HTTPS `APP_ORIGIN`, and the production Clerk
webhook signing secret. Set `DATABASE_URL` to the TLS-verified transaction
pooler with the restricted runtime role. Keep `DIRECT_URL` in the migration
environment. Provision both database roles before replaying migrations. Apply
reviewed migrations from a trusted release job after taking a database backup
and rehearsing restore on a separate database.

Set `GROQ_API_KEY`, `AI_FAST_MODEL`, `AI_REASONING_MODEL` and the relevant
`AI_*` budgets from .env.example. Schedule authenticated GET requests to
`/api/ai/worker` using `CRON_SECRET`. Confirm the Vercel plan supports the
60-second worker and 180-second interview route execution settings. Monitor
worker failures, database connection utilization, and provider rate limits.
Review sanitized errors in Vercel runtime logs.

For administration, set `CLERK_BANK_ADMIN_IDS` to comma-separated Clerk user
IDs and `BANK_ADMIN_DATABASE_URL` to a separately pooled, TLS-verified
connection for `interview_bank_admin`. This role can read, insert, and update
bank items. The runtime role can read published questions. Authorized admins
can create drafts and publish or unpublish them in Question Bank. Review
questions for correctness before publishing.

To populate minimal curated inventory, apply `prisma/seed-curated.sql` with
psql as the migration owner after migrations. Its stable IDs allow safe replay.
It provides five questions for a JavaScript, Easy, MCQ interview. Publish
additional inventory for other configurations.

Interview creation allows 30 new sessions per account per rolling hour, including drafts. PostgreSQL serializes competing creates for each account. Replaying an existing submission key consumes no extra slot. The limit bounds draft storage while allowing repeated practice. AI concurrency, request and token budgets are shared across instances through PostgreSQL. Synchronous quota refusals return HTTP 429 with Retry-After.

## Tests and limitations

Run `npm run lint`, `npm run typecheck`, and `npm run build`. Run unit tests
with `node --test prisma/tests/database-url.mjs prisma/tests/evaluation.mjs prisma/tests/provider.mjs prisma/tests/dictation.mjs prisma/tests/request-body.mjs prisma/tests/configuration.mjs`.
Use a disposable PostgreSQL database on 127.0.0.1 with a name ending in
`_test`. Set `TEST_DATABASE_URL` to its owner URL and
`TEST_RUNTIME_DATABASE_URL` to its restricted runtime URL before running
`npm run db:test`. Also set `TEST_BANK_ADMIN_DATABASE_URL` to the same database
using its bank-admin login for the interview integration test. Run both integration tests using
`node --test prisma/tests/interviews.mjs prisma/tests/clerk.mjs` against the
isolated database.

Voice uses browser dictation and depends on browser support and microphone
permission. Debugging answers are graded from text and are never executed.
Curated availability depends on published inventory. Bookmarks, study plans,
mock-interview landing, and resume-interview landing remain placeholders.

## Screenshots

Local production build landing page at desktop and mobile widths.

![Calibr landing page at desktop width](calibr-1440.png)

![Calibr landing page at mobile width](calibr-390.png)

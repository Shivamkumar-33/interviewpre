# Kinetix Prep

Run `npm run dev` after development setup, then open http://localhost:3000. The landing page includes a four-step interview demonstration and a persistent Carbon/Chalk theme. Preview answers and scores are examples. Use Sign in to access the private dashboard with account settings, owner-scoped interview metrics, recent sessions and topic activity. Practice modules have protected informational pages until their respective features are implemented.

The workspace uses the Carbon & Acid Lime design system, a collapsible desktop sidebar, mobile navigation, and shared Tailwind UI components. Use `npm run lint`, `npm run typecheck` and `npm run build` to check changes.

## Database foundation

Interview Prep AI uses PostgreSQL (Supabase) and Prisma ORM 7. Six tables in the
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
   ```

   Set the role's password securely (for example, `\password interview_runtime`
   in an interactive `psql` session). The migration grants the role schema usage
   and application table DML access. The role must also exist on any separate
   shadow database cluster. Use a migration owner with permission to create and
   manage the private schema and grant these privileges.
3. Configure `DATABASE_URL` with the restricted login and Supabase transaction
   pooler, `DIRECT_URL` with the migration owner and direct connection (or
   session pooler if IPv4 is required), and optionally `SHADOW_DATABASE_URL`
   with a separate, disposable development database. Use verified TLS for
   hosted connections. If a certificate is required, configure the provider CA
   in the driver/connection setup. Keep credentials outside Git.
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

Run `npm run db:test` from the project root to exercise disposable runtime fixtures and inspect permissions with the migration owner. Both transactions roll back. The migration ledger is in `public`. Use the verified TLS parameters in `.env.example` with the bundled public Supabase CA.

## Clerk account setup

1. Create a Clerk development instance. Enable email and password, require verification of the primary email, enable password recovery and the Google connection. Configure the session lifetime, profile editing and self-service deletion for this instance.
2. Set the Clerk keys and routes listed in .env.example. Set APP_ORIGIN to the exact application origin, including the development port. Keep the signing secret and server secret in the server environment. Configure the publishable key before building the client. Use separate production credentials, Google OAuth credentials and authorized origins.
3. In Clerk, subscribe an HTTPS endpoint at /api/webhooks/clerk to user.created, user.updated and user.deleted. Set that endpoint's signing secret. For local delivery use a development HTTPS endpoint forwarding to the local app. Apply a deployment-level rate limit to the webhook with enough burst capacity for provider retries; monitor rejected deliveries and retryable 503 responses.
4. Review the Clerk identity migration and verify a recovery point before applying it to the intended database. It locks the users table and aborts when legacy users exist. For a populated target, first introduce nullable Clerk linkage, verify control of both identities, and backfill by internal UUID before retiring legacy credentials. Email alone cannot establish ownership.
5. Use /register and /login for account access and /dashboard for the profile menu and sign-out. Account routes require Clerk configuration. The public landing page remains available independently.

Server reads resolve the Clerk session to the internal user UUID. Scope every future resource query by that UUID. Profile reconciliation requests the current verified primary email from Clerk, so provider outages can temporarily prevent access. Signed deletion clears the local name, email and image while retaining the Clerk ID, UUID and linked interview data. The terminal row blocks later deliveries from restoring that identity. Review separate data-erasure requests against this retention policy. Account recovery, delivery and OAuth acceptance checks require a development Clerk instance and disposable accounts.

After building, run `node --test prisma/tests/clerk.mjs` with TEST_DATABASE_URL set to a migrated disposable loopback database. This test exercises signed HTTP deliveries using a local simulated Clerk API and temporary identities. It does not contact a live Clerk instance.

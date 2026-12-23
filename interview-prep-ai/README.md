This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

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
   represent individual users. Treat passwords as secrets and hash them with
   bcrypt or Argon2id before insertion.

Prisma Client is generated into `src/generated/prisma` before development and
production builds. `src/lib/db.ts` uses the pooled runtime connection exclusively.
Keep the migration URL out of the deployed application environment. Run
`npm run db:generate`, `npm run typecheck`, `npm run lint` and `npm run build` to
verify changes. Production schema deployment is a separate migration step.

The npm overrides pin patched `effect` and `mysql2` transitive dependencies
while retaining Prisma 7. Recheck the overrides when updating Prisma.

For database integration verification, connect `psql` to the isolated migrated
test database as its migration owner and run `\i prisma/tests/constraints.sql`
from the project root. The script checks constraints, runtime access, RLS and
cascading deletes in a transaction that rolls back its fixtures.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

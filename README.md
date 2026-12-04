# Health Record

A personal dashboard for your health details and medical reports. Upload lab reports in any common format, review the values Claude reads from them, and see your results as trends over time.

## What it does

- **Profile**: name, date of birth, sex, height, weight, conditions, medications, allergies.
- **Reports**: upload PDFs, scans or photos (JPEG/PNG/WebP), CSV, Word or Excel files up to 20 MB, or type values in by hand.
- **Extraction**: Claude (`claude-opus-5-5`) reads each report and returns every result, both as printed and normalized to a standard name (LOINC) and unit. Nothing is saved until you review and confirm it.
- **Overview**: trend chart per test with its reference range, values that are out of range or changed by 20%+ since last time, and a plain-language summary of the latest report.

## Privacy and security

- Login is required; passwords are hashed with scrypt, sessions are signed HTTP-only cookies.
- Uploaded files are encrypted with AES-256-GCM before they're written to disk.
- Every row belongs to a user, and every query is scoped to the signed-in user.
- The audit log records actions (upload, extract, confirm, delete) and never health values.
- Reading a report sends that file to the Anthropic API. Nothing else leaves your machine.
- Deleting a report deletes its file and results.

## Setup

Requirements: Node 22+, and Postgres 16+ (or Docker).

```bash
npm install
cp .env.example .env
# Fill in .env:
#   FILE_ENCRYPTION_KEY=$(openssl rand -base64 32)
#   SESSION_SECRET=$(openssl rand -base64 48)
#   ANTHROPIC_API_KEY=sk-ant-...   (from https://platform.claude.com)

docker compose up -d          # starts Postgres on :5432
npx drizzle-kit migrate       # creates the tables (needs DATABASE_URL in your shell: `set -a; . ./.env; set +a`)
npm run dev                   # http://localhost:3000
```

The first visit asks you to create the account. After that, sign-up is closed (single-user mode).

Back up `FILE_ENCRYPTION_KEY`: without it, stored report files can't be decrypted.

## Project layout

```
src/db/schema.ts          users, profiles, reports, results, audit_log
src/lib/extract.ts        Claude extraction (structured output schema + file conversion)
src/lib/analysis.ts       groups results into per-test trends and flags
src/lib/storage.ts        encrypted file storage
src/app/(app)/            signed-in pages: overview, reports, profile
src/app/login/            account setup and sign-in
```

## Not done yet

- iPhone HEIC photos need exporting as JPEG first.
- Multi-user sign-up (the data model is already per-user).
- Export of all data.

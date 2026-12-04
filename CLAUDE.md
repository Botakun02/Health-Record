@AGENTS.md

# Health Record: project context

A personal health dashboard. One user for now (the owner), built so it can go multi-user later.

## Decisions so far
- Stack: Next.js 16 (App Router, server actions), TypeScript, Tailwind 4, Postgres via Drizzle ORM.
- Single-user mode: the first visit creates the account, after that sign-up is closed. Every table row has `user_id` and every query is scoped to the signed-in user.
- Report reading is **free and local by default** (`EXTRACTOR=local`): PDF text layer, Tesseract OCR for scans/photos, and a rule-based lab-line parser (`src/lib/local-extract/`). The owner does not want to pay for the Claude API, so don't make it required. `EXTRACTOR=claude` is optional.
- Extracted values are never saved directly: they go to a review screen and are saved only when the user confirms.
- Values are normalized to a LOINC code and a standard unit (conversions in `src/lib/local-extract/analytes.ts`), and the raw printed values are kept alongside.
- Privacy: files encrypted with AES-256-GCM on disk, scrypt password hashes, signed HTTP-only session cookie (12h), audit log of actions without health values.
- Commits are authored by the owner. Do not add Claude co-author or session trailers to commit messages.

## Running locally (Windows/PowerShell)
- Docker Desktop runs Postgres on port **5433** (`docker compose up -d`); `.env` must use `localhost:5433`.
- `npx drizzle-kit migrate` (reads `.env` itself), then `npm run dev`.
- `.env` needs `FILE_ENCRYPTION_KEY` and `SESSION_SECRET`, generated with
  `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`.

## Open items
- Login sessions last 12h from sign-in; owner asked about this, possibly make it longer or sliding.
- No password reset or login rate limiting yet (fine while local only).
- HEIC photos unsupported (export as JPEG); OCR is English only.
- Data export not built yet.
- Not yet tested on a real lab report.

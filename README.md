# Apna Interview V2

A career-preparation studio for resume ATS reviews, job matching, interview practice, and career coaching with Interview AI.

**Live app:** https://apnainterview9.vercel.app
**API health:** https://server-chi-self-68.vercel.app/health

## Production architecture

```text
Next.js on Vercel
  └─ Firebase Authentication issues an ID token
       └─ Express API on Vercel verifies the token with Firebase Admin
            └─ Prisma stores per-user data in Neon PostgreSQL
```

- Authentication is hosted by **Firebase Authentication**.
- The Express API in `server/` runs on Vercel in Sydney (`syd1`), alongside the Neon project `apna-interview` (`aws-ap-southeast-2`).
- Prisma uses the pooled Neon URL for the API and the direct URL for schema migrations. The server database role owns the tables and bypasses row-level security (RLS), so the API must scope user data to the verified Firebase UID.
- Browser clients use the API. RLS is enabled without client policies. The security migration also revokes grants from `anon` and `authenticated` where those roles exist.
- Resume ATS and job-match scoring are deterministic local server logic; PDFs and resumes are not sent to an LLM for scoring.
- Interview generation, evaluation, and Interview AI use Gemini Flash Lite through a server-only, API-restricted key. If a provider is unavailable, quality local fallbacks keep practice flows usable. `GROQ_API_KEY` remains an optional alternate provider.

## V2 capabilities

- Modern Career Studio UI with dashboard, activity, profile, responsive navigation, and Interview AI.
- Explainable ATS scoring with section, contact, skill, evidence, action-verb, and measurable-result checks.
- Resume-to-job matching with matched/missing skills, role terms, and concrete recommendations.
- Technical, behavioral, HR and mixed interviews. Each answer is graded before the follow-up. Ending early saves a review of the answered questions only.
- If grading fails, the API retries outstanding answers together at completion. The review distinguishes AI grades, local estimates and passes. **Retry AI grading** in the review or History rechecks only estimates using saved questions and answers. It preserves successful grades and updates the saved total when grades are recovered. Pasted context is unavailable after the interview.
- Interviews use spoken answers only. A ten-second silence triggers a spoken check-in. A further ten seconds without a response skips the question without scoring it. Saying “more time” extends the wait.
- The setup screen previews the camera. Joining starts local camera and microphone recording where supported. Browser dictation uses the selected language. If it returns no transcript despite voice activity, the current answer's audio alone is sent to Gemini for transcription. The API stores text, not media. Camera clips stay in the tab.
- The six company presets use curated opening prompts adapted from public guidance or candidate accounts, linked in the room and review. Other companies use the supplied context. No live scraping is required.
- Firebase email/password and Google authentication.
- User-isolated profile, resume, job-match, and interview history.

## Local development

### Frontend

```bash
cd client
npm install
copy .env.example .env.local
npm run dev
```

### API

```bash
cd server
npm install
copy .env.example .env
# Set DATABASE_URL, DIRECT_URL and the server credentials in .env.
npx prisma migrate deploy
npm run dev
```

The frontend runs on `http://localhost:3000`; the API runs on `http://localhost:5050`.

### Required environment variables

`client/.env.local`

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
NEXT_PUBLIC_API_URL=http://localhost:5050
```

`server/.env`

```env
PORT=5050
CLIENT_ORIGIN=http://localhost:3000
DATABASE_URL=postgresql://USER:PASSWORD@ep-example-pooler.us-east-1.aws.neon.tech/neondb?sslmode=verify-full
DIRECT_URL=postgresql://USER:PASSWORD@ep-example.us-east-1.aws.neon.tech/neondb?sslmode=verify-full
FIREBASE_PROJECT_ID=...
FIREBASE_CLIENT_EMAIL=...
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# Gemini powers hosted interview and Interview AI responses. Keep this server-only.
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-flash-lite-latest

# Optional alternate LLM provider; it takes precedence when configured.
GROQ_API_KEY=...
GROQ_MODEL=openai/gpt-oss-20b
```

## Validation

```bash
npm --prefix server test
npm --prefix client test
npm --prefix client run lint
npm --prefix client run build
```

## Deployment notes

Run `npx prisma migrate deploy` from `server/` with `DIRECT_URL` set to the target database. Prisma falls back to `DATABASE_URL` for local PostgreSQL. Vercel only needs the pooled `DATABASE_URL` at runtime. Keep both URLs out of the frontend. When adding a public table, enable RLS and revoke any client privileges on the table and its sequences in the same migration.

### One-time Supabase transfer

Production switched to Neon on 21 December 2026. Supabase is a snapshot of the data at cutover. New writes go only to Neon. The steps below document the original transfer to an empty destination.

1. Use a fresh Neon database, apply all six migrations and keep writes paused during the final transfer and switch. The script is specific to the five application tables in this schema.
2. In the server process environment, set `SOURCE_DATABASE_URL` to the Supabase session pooler URL without SSL parameters, `SUPABASE_CA_FILE` to the [Supabase CA certificate](https://supabase.com/docs/guides/platform/ssl-enforcement) file path, and `DIRECT_URL` to the direct Neon URL with `sslmode=verify-full`.
3. From `server/`, run `node scripts/transfer-postgres.mjs`. It checks the migration checksums and RLS, refuses populated target tables, and compares the rows and ID sequences before committing. Run `node scripts/transfer-postgres.mjs --verify` to repeat the comparison without writing.
4. Change the API's `DATABASE_URL` to the matching Neon pooled URL and redeploy. Check `/health`, sign-in and saved history before resuming writes. Retain Supabase for rollback. Reconcile any writes made on Neon before switching back.

The Vercel frontend project uses `client` as its root directory. The separate API project uses `server` as its root directory. Both track `main` for production deployments. Production environment variables are configured in each Vercel project; Firebase Admin credentials are stored only as Vercel secrets, never in Git.

For a new production domain, add it to Firebase Authentication's Authorized Domains and update the API's `CLIENT_ORIGIN` secret.


# Apna Interview V2

A modern career-preparation studio for resume ATS reviews, job matching, interview practice, and focused career coaching.

**Live app:** https://apnainterview9.vercel.app
**API health:** https://server-chi-self-68.vercel.app/health

## Production architecture

```text
Next.js on Vercelc
  └─ Firebase Authentication issues an ID token
       └─ Express API on Vercel verifies the token with Firebase Admin
            └─ Cloud Firestore (asia-south1) stores per-user data
```

- Authentication is hosted by **Firebase Authentication**.
- The backend is the Express API in `server/`, deployed as a Vercel serverless function.
- Persistent application data is stored in **Cloud Firestore**, not Supabase or PostgreSQL. This removes the Supabase free-tier inactive-project pause from the product path.
- Firestore rules deny browser-level database access. The API verifies the user token and scopes every read and write to that user.
- Resume ATS and job-match scoring are deterministic local server logic; PDFs and resumes are not sent to an LLM for scoring.
- Interview generation, evaluation, and Orbit career coach use Gemini Flash Lite through a server-only, API-restricted key. If a provider is unavailable, quality local fallbacks keep practice flows usable. `GROQ_API_KEY` remains an optional alternate provider.

## V2 capabilities

- Modern Career Studio UI with dashboard, activity, profile, responsive navigation, and Orbit coach.
- Explainable ATS scoring with section, contact, skill, evidence, action-verb, and measurable-result checks.
- Resume-to-job matching with matched/missing skills, role terms, and concrete recommendations.
- Timed mock interviews with technical, behavioral, and mixed modes, difficulty settings, answer drafts, review, scorecards, and history.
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
FIREBASE_PROJECT_ID=...
FIREBASE_CLIENT_EMAIL=...
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"

# Gemini powers hosted interview and Orbit responses. Keep this server-only.
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-flash-lite-latest

# Optional alternate LLM provider; it takes precedence when configured.
GROQ_API_KEY=...
GROQ_MODEL=openai/gpt-oss-20b
```

## Validation

```bash
cd server && npm run build
cd client && npm run lint && npm run build
```

## Deployment notes

The Vercel frontend project uses `client` as its root directory. The separate API project uses `server` as its root directory. Both track `main` for production deployments. Production environment variables are configured in each Vercel project; Firebase Admin credentials are stored only as Vercel secrets, never in Git.

For a new production domain, add it to Firebase Authentication's Authorized Domains and update the API's `CLIENT_ORIGIN` secret.


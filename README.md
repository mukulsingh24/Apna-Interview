# Apna Interview V2

A modern career-preparation studio for resume ATS reviews, job matching, interview practice, and focused career coaching.

**Live app:** https://apnainterview9.vercel.app
**API health:** https://server-chi-self-68.vercel.app/health

## Production architecture

```text
Next.js on Vercel
  └─ Firebase Authentication issues an ID token
       └─ Express API on Vercel verifies the token with Firebase Admin
            └─ Apna Interview Supabase Postgres stores per-user data
```

- Authentication is hosted by **Firebase Authentication**.
- The backend is the Express API in `server/`, deployed as a Vercel serverless function.
- Persistent application data is stored in **Apna Interview's Supabase Postgres** database. The deleted Archscale Supabase project is not used anywhere in this application.
- The API verifies the Firebase user token and scopes every database read and write to that user.
- Resume ATS and job-match scoring are deterministic local server logic; PDFs and resumes are not sent to an LLM for scoring.
- Interview generation, evaluation, and Orbit career coach use Gemini Flash Lite through a server-only, API-restricted key. If a provider is unavailable, quality local fallbacks keep practice flows usable. `GROQ_API_KEY` remains an optional alternate provider.

## V2 capabilities

- Modern Career Studio UI with dashboard, activity, profile, responsive navigation, and Orbit coach.
- Explainable ATS scoring with section, contact, skill, evidence, action-verb, and measurable-result checks.
- Resume-to-job matching with matched/missing skills, role terms, and concrete recommendations.
- Timed voice interviews with spoken questions, live transcription, a mirrored camera preview, and on-device face tracking. Completed interviews retain the existing transcript review, scorecards and history.

- Firebase email/password and Google authentication.
- User-isolated profile, resume, job-match, and interview history.

### Voice interview

Open `/interview` on HTTPS or localhost and select **Start voice interview**. Allow camera and microphone access. The interviewer reads each question using browser speech synthesis. When the status changes to **Listening**, respond aloud. Editing the transcript mutes dictation. Select **Unmute** to continue speaking. Browser speech services may process audio remotely. Where speech recognition is unavailable, type your answer.

**Video off** releases the camera. **End** stops playback, dictation and video. Incomplete sessions can resume on the same page. Scoring uses the submitted answers only. The video and face coordinates stay in the browser.

The client serves the [MediaPipe BlazeFace short-range model](https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite) locally. The npm dev and build scripts copy the matching WebAssembly runtime from `@mediapipe/tasks-vision` into `public/vision`.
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
DATABASE_URL=postgresql://postgres.<apna-interview-project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?pgbouncer=true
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

The Vercel frontend project uses `client` as its root directory. The separate API project uses `server` as its root directory. Both track `main` for production deployments. Production environment variables are configured in each Vercel project; the Apna Interview `DATABASE_URL` and Firebase Admin credentials are stored only as Vercel secrets, never in Git.

For a new production domain, add it to Firebase Authentication's Authorized Domains and update the API's `CLIENT_ORIGIN` secret.

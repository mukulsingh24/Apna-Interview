# Apna Interview

[Live app](https://apnainterview9.vercel.app) · [API health](https://server-chi-self-68.vercel.app/health) · [Local setup](#local-setup) · [Deployment](#deployment)

Apna Interview helps job seekers check a resume, find open roles, track applications and practice interviews. Upload a PDF once during a session to rank listings or compare it with a specific job description. Practice a role with Orbit, the voice interviewer, then review your answers and scores.

## Features

| Workspace | What you can do |
| --- | --- |
| Dashboard | Review recent activity and your latest resume, job match and interview scores. |
| Resume Check | Upload a text-based PDF up to 5 MB. Get a score out of 100 with feedback on sections, skills, readability and evidence of impact. |
| Job Search | Filter openings by role, employer, location, work mode, job type and keywords. Sort by recency or resume match. |
| Job Match | Paste a job description to compare required skills and keywords with your resume. |
| Interview Prep | Choose a role, difficulty and technical, behavioral or mixed interview. Answer by voice or keyboard and receive a question-by-question review. |
| History | Review past scores, reopen external job listings and confirm which applications you submitted. |
| Profile and Orbit | Set your target role and skills. Ask the career coach for suggestions based on your profile and recent results. |

### Job sources and tracking

The API reads employer boards from [Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api), [Greenhouse](https://developers.greenhouse.io/job-board.html) and [Lever](https://github.com/lever/postings-api). The [board configuration](server/src/services/jobBoards.ts) lists the employers. The combined feed also includes a page of recent remote openings from [Himalayas](https://himalayas.app/api). Use **Remote jobs on Himalayas** to search that directory by keyword and country across pages.

The combined feed is cached for two minutes per API instance. **Refresh** requests a new check. Coverage and freshness depend on each source. Employer mix prioritizes different companies on the first page. With a resume, the default ranking weights recognized skills at 70% and keywords at 30%. If only one is available, it receives the full weight.

Selecting **Apply** opens the external listing and saves it under **History → Applications**. After submitting on the external site, choose **Mark as applied**. The application status is self-reported. Reopening a listing preserves the status.

### Adaptive interviews

1. Open **Interview Prep** over HTTPS or localhost, choose a role and select 3, 5, 7 or 10 questions.
2. Start the session. Allow microphone access for dictation and camera access for video. You can turn video off or type instead.
3. When the interviewer finishes speaking, answer aloud. A finalized transcript advances after three seconds of silence. Disable auto-advance to use **Next** manually.
4. Orbit builds the next question from the conversation. Saying “I don’t know” moves to a new topic. Editing an earlier answer replaces later turns.
5. Finish to see your score, feedback and recommended topics. An incomplete session can resume while the page stays open.

Video and face coordinates stay in the browser. Speech recognition may use the browser vendor’s speech service. The API saves submitted transcripts and can send them to the configured AI provider. Resume and job match scoring use local server logic. Job providers never receive resume text.

## Architecture

```text
Next.js client on Vercel
  ├── Firebase Authentication (email/password and Google)
  ├── Web Speech API and MediaPipe face detection
  └── HTTPS requests with Firebase ID tokens
        └── Express API on Vercel
              ├── Firebase Admin token verification
              ├── Prisma → Supabase Postgres
              ├── Public job feeds
              └── Groq or Gemini for interviews and coaching
```

| Layer | Technologies |
| --- | --- |
| Web | Next.js 16, React 19, TypeScript, Tailwind CSS 4, React Icons |
| API | Node.js 24, Express, TypeScript, Multer, pdf-parse |
| Data | PostgreSQL, Prisma 7, Supabase |
| Voice and camera | Browser speech synthesis and recognition, MediaPipe Tasks Vision |

## Project structure

```text
client/
  app/                   Public pages, authentication and dashboard routes
  components/            Shared controls, resume tools and interview room
  public/                Static assets and face detection model
  scripts/               Vision runtime setup and UI text checks
server/
  api/index.ts           Vercel entry point
  prisma/                Database schema and migrations
  src/
    config/              Firebase Admin and Prisma clients
    controllers/         Account, interview and analysis handlers
    middleware/          Authentication and uploads
    routers/             Express routes
    services/            Job providers, scoring and AI integrations
  tests/                 Node test suite
```

## Local setup

Install Node.js 24 and npm. Prepare a PostgreSQL database and a Firebase project with email/password and Google sign-in enabled. Add localhost to the Firebase authorized domains for development.

```sh
git clone https://github.com/mukulsingh24/Apna-Interview.git
cd Apna-Interview
```

Copy [client/.env.example](client/.env.example) to `client/.env.local` and [server/.env.example](server/.env.example) to `server/.env`. Replace the placeholders before installing the API dependencies.

| File | Settings |
| --- | --- |
| `client/.env.local` | Set the six `NEXT_PUBLIC_FIREBASE_*` fields from the Firebase web app configuration. Set `NEXT_PUBLIC_API_URL=http://localhost:5050`. |
| `server/.env` | Set `PORT=5050`, `CLIENT_ORIGIN=http://localhost:3000` and `DATABASE_URL` for your development database. |
| `server/.env` | Set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` from the same Firebase project's service account. Preserve the escaped line breaks in the private key. |
| `server/.env` | Optionally set `GROQ_API_KEY` and `GROQ_MODEL` or `GEMINI_API_KEY` and `GEMINI_MODEL`. Groq takes precedence. Remove unused key placeholders to enable the local fallback. |

Keep private keys, database credentials and model API keys on the server. Never commit environment files containing secrets.

### Start the API

```sh
cd server
npm ci
npx prisma migrate deploy
npm run dev
```

Check [localhost:5050/health](http://localhost:5050/health) for database connectivity.

### Start the web app

In a second terminal from the repository root, run

```sh
cd client
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The development and production build scripts copy the matching MediaPipe WebAssembly runtime into `public/vision`.

## API reference

All routes below except the health check require an `Authorization: Bearer <Firebase ID token>` header. The server scopes stored records to the authenticated Firebase UID.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Check API and database connectivity |
| GET, PUT | `/api/profile` | Read or save the career profile |
| POST | `/api/resume/upload` | Analyze a PDF |
| POST | `/api/job-match/search` | Search jobs and optionally rank by resume |
| POST | `/api/job-match/analyze` | Compare a resume and a job description |
| GET, POST | `/api/job-match/applications` | List or record external openings |
| PATCH | `/api/job-match/applications/:id` | Confirm or undo an application |
| POST | `/api/interview/start` | Start a session with one question |
| POST | `/api/interview/:id/next` | Submit an answer and request the next turn |
| POST | `/api/interview/:id/complete` | Score a completed interview |
| GET | `/api/{resume,job-match,interview}/history` | Load activity for the selected module |
| POST | `/api/chat` | Ask Orbit for career guidance |

## Validation

From the repository root, run

```sh
cd server
npm run build
node --test tests/jobs-interview.test.mjs
cd ../client
npm run lint
npm run build
```

The job and interview tests use mocked provider responses. Client lint also checks JSX and UI strings for corrupted punctuation.

## Deployment

Both Vercel projects deploy from the `main` branch of this repository.

| Project | Root directory | Production |
| --- | --- | --- |
| `apna-interview` | `client/` | [Next.js web app](https://apnainterview9.vercel.app) |
| `server` | `server/` | [Express API](https://server-chi-self-68.vercel.app) |

Configure each project's environment variables separately. Set the client's `NEXT_PUBLIC_API_URL` to the deployed API origin and the API's `CLIENT_ORIGIN` to the web app origin. Add the production web domain to Firebase Authentication's authorized domains.

For schema changes, review the migration and run `npx prisma migrate deploy` from `server/` against the intended database before releasing code that uses it. After deployment, check the [health endpoint](https://server-chi-self-68.vercel.app/health) and the sign-in flow.

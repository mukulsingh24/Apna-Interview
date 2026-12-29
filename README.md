<img src="client/app/icon.svg" width="64" height="64" alt="" />

# Apna Interview

Apna Interview helps students and job seekers prepare for a specific role. You can compare your resume with a job description, practice answering interview questions aloud, and use the feedback to decide what to work on next.

## Features

- **Resume review** — Upload a PDF to get an ATS readiness estimate out of 100 and suggestions for improving your resume.
- **Job matching** — Compare your resume with a job description to see which skills and keywords match and which are missing.
- **Job and internship search** — Browse openings, filter by role, location or experience level, and track your applications.
- **Mock interviews** — Choose a technical, behavioral, HR or mixed interview and practice with five or ten questions.
- **Career coaching** — Ask Interview AI for advice based on your profile, target role and recent feedback.
- **Activity history** — Revisit resume reports, job comparisons, interview transcripts and scores.

## Unique Features

- **See where every resume point comes from.** A rules-based scorer checks contact details, structure, skills in use, contributions, measurable impact and readability. Resume scoring runs on the server without sending the PDF to an AI model.
- **Practice follow-up questions.** The interviewer grades each answer before choosing the next question. A strong answer can lead to a tougher scenario, while a difficult one can lead to a simpler prompt.
- **Take time to think.** Say “more time” to extend a pause. If you stay silent after a check-in, the interviewer moves on and leaves that question out of your score.
- **Recover missing AI feedback.** The review labels local estimates and automatically retries them when the interview ends. You can retry any remaining estimates from Activity without changing answers that already have AI grades.
- **Stay in frame.** A camera and microphone are required for interview practice. MediaPipe checks for a face on your device before the first question. If you move out of view, a spoken reminder and on-screen message help you resume. The pause does not count as silence.
- **Review your delivery privately.** Camera recordings stay in the browser tab. If browser dictation misses speech, the app sends only that answer’s audio to Gemini for transcription. Grading uses the transcript.

## File Structure

```text
apna-interview/
├── client/
│   ├── app/                 Pages, layouts and sign-in flows
│   ├── components/
│   │   ├── dashboard/       Resume reviews, jobs and career coaching
│   │   ├── home/            Landing page sections
│   │   └── interview/       Interview setup, voice controls and feedback
│   ├── public/              Images and face detection model
│   ├── scripts/             Browser tests and build helpers
│   └── types/               Shared frontend types
├── server/
│   ├── api/                 Vercel entry point
│   ├── prisma/              Database schema and migrations
│   ├── src/
│   │   ├── config/          Database and Firebase setup
│   │   ├── controllers/     Request handling
│   │   ├── middleware/      Authentication and file uploads
│   │   ├── routers/         API routes
│   │   └── services/        Resume scoring, job search and interview logic
│   └── tests/               API and scoring tests
└── README.md
```

## Tech Stack

| Area | Technologies |
| --- | --- |
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | Neon PostgreSQL, Prisma |
| Authentication | Firebase Authentication, Firebase Admin SDK |
| Interview AI | Google Gemini Flash Lite, optional Groq support |
| Resume processing | unpdf, Multer, custom scoring rules |
| Voice and camera | Web Speech API, MediaRecorder, MediaPipe |
| Testing | Node.js test runner, jsdom |
| Deployment | Vercel |

## Planned Improvements

- Show how resume scores, job matches and interview performance change over time.
- Recommend jobs and internships based on skills, experience and career goals.
- Use feedback from previous interviews to build practice sessions around topics that need more work.

---

Suggestions, bug reports and pull requests are welcome.

**Made by Mukul Singh**

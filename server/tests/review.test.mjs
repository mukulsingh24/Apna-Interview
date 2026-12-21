import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeResumeLocally as review,
  analyzeJobMatchLocally as fit,
  InvalidDocument,
  findSkills,
  unpackReport,
} from "../dist/src/services/ats.service.js";
import { classify, searchJobs } from "../dist/src/services/jobs.service.js";
import {
  nextInterviewQuestion as next,
  EvaluateInterview,
} from "../dist/src/services/api.service.js";

const student = `Mira Kumar
mira@example.test  +91 9999999999
Education
B.Tech Computer Science, Example College of Engineering, 2027
Technical Skills
Python, SQL, Git, React.
Academic Projects
- Built a Python tracker for 300 students in my college.
- Designed a SQL schema for a campus library.
- Reduced load times by 25% with caching and indexes.
- Tested forms on three browsers and documented my findings.`;
const certificate = `Certificate of Completion
This is to certify that Mira has successfully completed our technical training in Python SQL and React.
Skills
Programming with functions and data structures
Education
College of engineering
Projects
Developed an application for real world clients and achieved a perfect score of 100%.
Contact info@example.test for more information.`;
const jd =
  "We require experience with SQL, Python and Docker. You will build tools for students and test services.";
test("non-resumes fail before a score can be produced", () => {
  for (const doc of [
    "",
    certificate,
    "aws skills 2025 ".repeat(400),
    "Job Description\n" + student,
    jd,
  ]) {
    assert.throws(() => review(doc), InvalidDocument);
    assert.throws(() => fit(doc, jd), InvalidDocument);
  }
  for (const text of [
    "Python SQL",
    certificate,
    student,
    "gardening ".repeat(60),
  ])
    assert.throws(() => fit(student, text), InvalidDocument);
});
test("campus projects count, points reconcile, certifications in a resume are allowed", () => {
  const result = review(
    student + "\nCertifications\nCertificate of completion",
  );
  assert.deepEqual(result.missingSections, []);
  assert.equal(
    result.factors.reduce((s, x) => s + x.max, 0),
    100,
  );
  assert.equal(
    result.atsScore,
    Math.round(result.factors.reduce((s, x) => s + x.points, 0)),
  );
  assert.equal(
    result.factors.find((x) => x.label === "Measurable impact").points,
    15,
  );
  assert.ok(
    review(student.replace("300 students", "students")).atsScore <
      result.atsScore,
  );
  assert.equal(
    review(
      student + "\n- Built a Python tracker for 300 students in my college.",
    ).factors[4].points,
    15,
  );
  assert.deepEqual(unpackReport({ strengths: ["legacy"] }).strengths, [
    "legacy",
  ]);
  assert.deepEqual(
    unpackReport({ strengths: { items: ["x"], factors: result.factors } })
      .factors,
    result.factors,
  );
});
test("match has no free points, recognises editor tools and punctuation", () => {
  const result = fit(student, jd);
  assert.ok(result.matchedSkills.includes("Python"));
  assert.deepEqual(result.missingSkills, ["Docker"]);
  assert.ok(fit(student + "\nDocker", jd).atsScore > result.atsScore);
  assert.equal(
    fit(
      student,
      "We require a video editor with experience in Premiere Pro, After Effects and colour grading.",
    ).atsScore,
    0,
  );
  assert.deepEqual(
    findSkills("C++. C#, React. JavaScript. Premiere Pro.").sort(),
    ["C++", "C#", "React", "JavaScript", "Premiere Pro"].sort(),
  );
});
test("filters distinguish freshers, editors and senior engineers", async (t) => {
  assert.equal(
    classify({ title: "Senior Engineer", description: "mentor new graduates" })
      .level,
    "Senior",
  );
  assert.equal(
    classify({ title: "Engineering intern", description: "" }).category,
    "Technical",
  );
  t.mock.method(globalThis, "fetch", async (url) =>
    Response.json({
      jobs: url.endsWith("/sarvam")
        ? [
            {
              isListed: true,
              title: "Video Editor Intern",
              descriptionPlain: "Edit video with Premiere Pro",
              workplaceType: "Hybrid",
              location: "Bengaluru",
              applyUrl:
                "https://jobs.ashbyhq.com/sarvam/12345678-abcd-abcd-abcd-123456789abc/application",
            },
          ]
        : [],
    }),
  );
  const opts = {
    role: "editors jobs",
    level: "Fresher",
    category: "Non-technical",
    mode: "Hybrid",
    location: "India",
  };
  assert.equal((await searchJobs("Premiere Pro", opts)).total, 1);
  assert.equal((await searchJobs("", { ...opts, mode: "Remote" })).total, 0);
});
test("a hesitant response gets encouragement, strong reasoning adds a constraint", async () => {
  process.env.GROQ_API_KEY = "";
  process.env.GEMINI_API_KEY = "";
  const ask = (answer) =>
    next("Video editor", "Easy", "Technical", [
      { questionId: 1, question: "What would you test?", answer },
    ]);
  const gentle = await ask("um um I am not sure.");
  assert.match(gentle.acknowledgment, /Take your time/);
  assert.match(gentle.question, /Video editor/);
  assert.match(
    (
      await ask(
        "I would test the opening because the results improved for 25 users.",
      )
    ).question,
    /scale/,
  );
});
test("hosted rubric is validated, totals recomputed and passes receive zero", async (t) => {
  process.env.GROQ_API_KEY = "";
  process.env.GEMINI_API_KEY = "test";
  const answers = ["I would test the feed", "pass"].map((answer, i) => ({
    answer,
    questionId: i + 1,
    question: "How would you verify the feed?",
  }));
  const entries = answers.map((a) => ({
    questionId: a.questionId,
    parts: [4, 2, 1],
    feedback: "Explain the test",
    guidance: "Check actual expiry dates",
  }));
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify({ questionFeedback: entries }) }],
          },
        },
      ],
    }),
  );
  const run = () => EvaluateInterview("Developer", "Medium", "Mixed", answers);
  const result = await run();
  assert.equal(result.overallScore, 35);
  assert.equal(result.questionFeedback[1].score, 0);
  entries[0].parts[0] = 12;
  assert.equal((await run()).hosted, false);
  process.env.GEMINI_API_KEY = "";
});

function pdfDocument(text) {
  const stream =
    "BT /F1 10 Tf 40 770 Td 18 TL " +
    text
      .split("\n")
      .map((line) => "(" + line + ") Tj T*")
      .join(" ") +
    " ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, i) => {
    const start = pdf.length;
    pdf += i + 1 + " 0 obj\n" + body + "\nendobj\n";
    return String(start).padStart(10, "0") + " 00000 n \n";
  });
  const start = pdf.length;
  return Buffer.from(
    pdf +
      "xref\n0 6\n0000000000 65535 f \n" +
      offsets.join("") +
      "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
      start +
      "\n%%EOF\n",
  );
}
const response = () => ({
  status(code) {
    this.code = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});
const user = { uid: "fixture" };
test("resume routes authenticate requests, validate previews and enforce PDF limits", async (t) => {
  process.env.DATABASE_URL = "postgresql://localhost:1/test";
  const { initializeApp, deleteApp } = await import("firebase-admin/app");
  const firebase = initializeApp({ projectId: "fixture" });
  t.after(() => deleteApp(firebase));
  const { adminAuth } = await import("../dist/src/config/firebaseAdmin.js");
  t.mock.method(adminAuth, "verifyIdToken", async () => user);
  const { default: express } = await import("express");
  const { default: routes } = await import("../dist/src/routers/resume.routes.js");
  const app = express();
  app.use(express.json(), routes);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise((resolve) => server.once("listening", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const authorization = "Bearer fixture";
  for (const path of ["/preview", "/upload", "/history"]) {
    const method = path === "/history" ? "GET" : "POST";
    assert.equal((await fetch(base + path, { method })).status, 401);
  }
  const preview = (resumeText) => fetch(base + "/preview", {
    method: "POST",
    headers: { authorization, "Content-Type": "application/json" },
    body: JSON.stringify({ resumeText }),
  });
  for (const invalid of [undefined, 123, "  "]) {
    assert.equal((await preview(invalid)).status, 400);
  }
  assert.equal((await preview(certificate)).status, 422);
  const valid = await preview(student);
  assert.equal(valid.status, 200);
  assert.equal((await valid.json()).analysis.atsScore, review(student).atsScore);

  // A failure while serializing the report must not expose an Express error page.
  app.set("json replacer", (key, value) => {
    if (key === "analysis") throw new Error("private report details");
    return value;
  });
  const failure = await preview(student);
  app.set("json replacer", undefined);
  assert.equal(failure.status, 500);
  assert.deepEqual(await failure.json(), {
    message: "Could not preview your resume. Please try again.",
  });

  const upload = async (...files) => {
    const body = new FormData();
    for (const bytes of files) {
      body.append("resume", new Blob([bytes], { type: "application/pdf" }), "test.pdf");
    }
    const result = await fetch(base + "/upload", {
      method: "POST", headers: { authorization }, body,
    });
    assert.ok((await result.json()).message);
    return result.status;
  };
  assert.equal(await upload(), 400);
  assert.equal(await upload("one", "two"), 400);
  assert.equal(await upload(Buffer.alloc(4 * 1024 * 1024 + 1)), 413);
  assert.equal(await upload("invalid PDF"), 422);
});

test("a database failure returns a useful message without disclosing the driver error", async (t) => {
  process.env.DATABASE_URL = "postgresql://localhost:1/test";
  const { default: prisma } = await import("../dist/src/config/prisma.js");
  const { getResumeHistory } = await import("../dist/src/controllers/resume.controller.js");
  t.mock.method(console, "error", () => {});
  const original = prisma.resumeAnalysis.findMany;
  t.after(() => { prisma.resumeAnalysis.findMany = original; });
  prisma.resumeAnalysis.findMany = t.mock.fn(async () => {
    throw new Error("private database details");
  });
  const result = await getResumeHistory({ user }, response());
  assert.equal(result.code, 500);
  assert.match(result.body.message, /resume history/i);
  assert.doesNotMatch(JSON.stringify(result.body), /private database details/);
});
test("upload controller rejects a certificate PDF without writing history and stores a valid report", async (t) => {
  process.env.DATABASE_URL = "postgresql://localhost:1/test";
  const { default: prisma } = await import("../dist/src/config/prisma.js");
  const { uploadResume } =
    await import("../dist/src/controllers/resume.controller.js");
  const save = (prisma.resumeAnalysis.create = t.mock.fn(
    async ({ data }) => data,
  ));
  const run = async (text) =>
    await uploadResume(
      { user, file: { buffer: pdfDocument(text), originalname: "resume.pdf" } },
      response(),
    );
  const rejected = await run(certificate);
  assert.equal(rejected.code, 422);
  assert.match(rejected.body.message, /certificate/i);
  assert.equal(save.mock.callCount(), 0);
  const valid = await run(student);
  assert.equal(valid.code, 200, JSON.stringify(valid.body));
  assert.equal(valid.body.analysis.factors.length, 6);
  assert.equal(save.mock.callCount(), 1);
  assert.match(valid.body.resumeText, /Mira Kumar/);
  assert.doesNotMatch(valid.body.resumeText, /Certificate of Completion/);
});
test("session API enforces ten questions and returns all answers in the final review", async (t) => {
  process.env.DATABASE_URL = "postgresql://localhost:1/test";
  process.env.GROQ_API_KEY = "";
  process.env.GEMINI_API_KEY = "";
  const { default: prisma } = await import("../dist/src/config/prisma.js");
  const { startInterview, advanceInterview, completeInterview } =
    await import("../dist/src/controllers/interview.controller.js");
  let session;
  const table = prisma.interviewSession;
  table.create = t.mock.fn(async ({ data }) => (session = { id: 5, ...data }));
  table.findFirst = t.mock.fn(async () => session);
  table.updateMany = t.mock.fn(async ({ data }) => {
    Object.assign(session, data);
    return { count: 1 };
  });
  table.update = t.mock.fn(async ({ data }) => Object.assign(session, data));
  await startInterview(
    {
      user,
      body: {
        targetRole: "Editor",
        interviewType: "Mixed",
        totalQuestions: 3,
        difficulty: "Easy",
      },
    },
    response(),
  );
  assert.equal(session.totalQuestions, 10);
  const params = { id: "5" };
  for (let questionId = 1; questionId < 10; questionId++) {
    const result = await advanceInterview(
      {
        params,
        user,
        body: {
          questionId,
          answer: questionId === 1 ? "uh um I am not sure" : "pass",
        },
      },
      response(),
    );
    assert.equal(result.body.questions.length, questionId + 1);
  }
  const done = await completeInterview(
    {
      params,
      user,
      body: {
        answers: [...session.answers, { questionId: 10, answer: "pass" }],
      },
    },
    response(),
  );
  assert.equal(done.body.session.answers.length, 10);
  assert.equal(done.body.evaluation.questionFeedback.length, 10);
  assert.ok(
    done.body.evaluation.questionFeedback.every(
      (f) => f.guidance && f.parts.length === 3,
    ),
  );
});

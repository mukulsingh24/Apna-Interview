import test from "node:test";
import assert from "node:assert/strict";
import { searchJobs } from "../dist/src/services/jobs.service.js";
import {
  GenerateInterviewQuestions,
  interviewContext,
  nextInterviewQuestion,
  isPass,
  EvaluateInterview,
} from "../dist/src/services/api.service.js";

test("job listings are public, board-specific, and cached without resume scores", async (t) => {
  const posting = {
    isListed: true,
    title: "Front end",
    location: "Delhi",
    descriptionPlain: "React TypeScript",
    applyUrl:
      "https://jobs.ashbyhq.com/sarvam/12345678-abcd-abcd-abcd-123456789abc/application",
  };
  const request = t.mock.method(globalThis, "fetch", async (url) => {
    if (url.endsWith("/linear")) throw Error("offline");
    return Response.json({
      jobs: [
        posting,
        { ...posting, isListed: false },
        { ...posting, applyUrl: "https://example.com/apply" },
      ],
    });
  });
  const first = await searchJobs("React TypeScript");
  const calls = request.mock.callCount();
  assert.ok(calls > 8);
  assert.equal(first.partial, true);
  assert.equal(first.jobs.length, 1);
  assert.equal(first.jobs[0].score, 100);
  assert.equal((await searchJobs("React")).jobs[0].score, 50);
  assert.equal((await searchJobs("")).jobs[0].score, null);
  assert.equal(request.mock.callCount(), calls);
  await searchJobs("", { refresh: true });
  assert.equal(request.mock.callCount(), calls * 2);
});

test("offline interviews have unique sequential questions across all modes", async () => {
  process.env.GROQ_API_KEY = "";
  process.env.GEMINI_API_KEY = "";
  for (const mode of ["Technical", "Behavioral", "Mixed", "HR"]) {
    for (const difficulty of ["Easy", "Medium", "Hard"]) {
      const { questions } = await GenerateInterviewQuestions(
        "Frontend Developer",
        difficulty,
        mode,
        10,
      );
      assert.equal(new Set(questions.map((q) => q.question)).size, 10);
      assert.ok(
        questions.every((q, i) => q.id === i + 1 && q.question.length > 15),
      );
    }
  }
});

test("mixed feed supports remote search, pagination, safe links and expired listing removal", async (t) => {
  const date = Date.now();
  const remote = {
    title: "Web developer",
    description: "<p>Typescript</p>",
    companyName: "Example",
    locationRestrictions: ["India"],
    pubDate: date / 1000,
    expiryDate: date / 1000 + 9000,
    applicationLink:
      "https://himalayas.app/companies/example/jobs/dev?utm_source=api",
  };
  let query;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("himalayas.app")) {
      query = new URL(url).searchParams;
      return Response.json({
        totalCount: 24,
        limit: 20,
        jobs: [remote, { ...remote, expiryDate: 1 }],
      });
    }
    if (url.includes("/gitlab/")) {
      const job = {
        title: "Developer",
        location: { name: "Bengaluru, India" },
        content: "&lt;p&gt;Build &amp;amp; test&lt;/p&gt;",
        first_published: new Date(date).toISOString(),
      };
      const jobs = Array.from({ length: 25 }, (_, i) => ({
        ...job,
        absolute_url: "https://job-boards.greenhouse.io/gitlab/jobs/" + i,
      }));
      return Response.json({
        jobs: [
          ...jobs,
          jobs[0],
          { ...job, absolute_url: "https://example.org/gitlab/jobs/42" },
        ],
      });
    }
    if (url.includes("lever.co"))
      return Response.json(
        url.includes("/cred?")
          ? [
              {
                text: "Developer",
                categories: { location: "Delhi" },
                createdAt: date,
                descriptionPlain: "Build products",
                workplaceType: "hybrid",
                applyUrl:
                  "https://jobs.lever.co/cred/12345678-abcd-abcd-abcd-123456789abc/apply",
              },
            ]
          : [],
      );
    return Response.json({ jobs: [] });
  });
  const first = await searchJobs("", { refresh: true });
  assert.equal(first.total, 27);
  assert.equal(first.jobs.length, 20);
  assert.equal(new Set(first.jobs.slice(0, 3).map((j) => j.company)).size, 3);
  assert.equal((await searchJobs("", { page: 2 })).jobs.length, 7);
  const matches = await searchJobs("", {
    location: "Bangalore",
    keyword: "build",
  });
  assert.equal(matches.total, 25);
  assert.equal(matches.jobs[0].description, "Build & test");
  const directory = await searchJobs("React", {
    remote: true,
    location: "India",
    role: "Web",
    page: 2,
  });
  assert.equal(directory.jobs.length, 1);
  assert.equal(directory.jobs[0].apply, remote.applicationLink);
  assert.equal(query.get("page"), "2");
  assert.equal(query.get("country"), "India");
  assert.equal(query.get("q"), "Web");
  assert.ok(!query.toString().includes("React"));
});

test("a clear pass gets a kind transition without a model request or a repeated question", async (t) => {
  process.env.GROQ_API_KEY = "";
  process.env.GEMINI_API_KEY = "mock";
  const calls = t.mock.method(globalThis, "fetch", async () => {
    throw Error("unexpected request");
  });
  for (const answer of [
    "I don’t know.",
    "I dont know",
    "I do not know the answer",
    "Sorry, I'm not sure",
    "skip please",
    "can we move on?",
  ]) {
    assert.ok(isPass(answer), answer);
  }
  assert.ok(!isPass("I don't know yet, but I would start by checking logs."));
  const transcript = [
    {
      questionId: 1,
      question: "A question about a role?",
      answer: "I don't know",
    },
  ];
  for (let i = 2; i <= 10; ++i) {
    const next = await nextInterviewQuestion(
      "Designer",
      "Medium",
      "Behavioral",
      transcript,
    );
    assert.equal(next.id, i);
    if (i === 2) assert.match(next.acknowledgment, /No problem/);
    assert.ok(!transcript.some((turn) => turn.question === next.question));
    transcript.push({ questionId: i, question: next.question, answer: "skip" });
  }
  assert.equal(calls.mock.callCount(), 0);
  process.env.GEMINI_API_KEY = "";
  const result = await EvaluateInterview(
    "Designer",
    "Medium",
    "Behavioral",
    transcript,
  );
  assert.equal(result.overallScore, 0);
});

test("hosted follow-ups see previous answers and local fallback handles a repeat", async (t) => {
  process.env.GROQ_API_KEY = "";
  process.env.GEMINI_API_KEY = "mock";
  const transcript = [
    {
      questionId: 1,
      question: "How would you improve latency?",
      answer: "I would cache results.",
    },
    {
      questionId: 2,
      question: "Which tool would you use?",
      answer: "I would choose Redis.",
    },
  ];
  const reply = {
    acknowledgment: "You would cache results in Redis.",
    question: "How would you invalidate the Redis cache?",
  };
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const body = JSON.parse(options.body);
    assert.deepEqual(
      JSON.parse(body.contents[0].parts[0].text).transcript,
      transcript,
    );
    return Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }],
    });
  });
  const next = () =>
    nextInterviewQuestion("Backend developer", "Easy", "Technical", transcript);
  assert.deepEqual(await next(), { id: 3, ...reply });
  transcript.push({
    questionId: 3,
    question: reply.question,
    answer: "I would expire Redis keys.",
  });
  const fallback = await next();
  assert.notEqual(fallback.question, reply.question);
  assert.match(fallback.question, /Redis/);
  process.env.GEMINI_API_KEY = "";
});

test("quick practice uses bounded context without saving the pasted documents", async (t) => {
  process.env.DATABASE_URL = "postgresql://localhost:1/test";
  process.env.GROQ_API_KEY = process.env.GEMINI_API_KEY = "";
  const { default: db } = await import("../dist/src/config/prisma.js");
  const { startInterview } = await import(
    "../dist/src/controllers/interview.controller.js"
  );
  const context = interviewContext({
    company: "  Example Co ",
    resume: "sample@example.com +91 9876543210 Portfolio",
    jobDescription: "SQL ".repeat(1100),
    focus: { invalid: true },
    unexpected: "extra",
  });
  assert.equal(context.jobDescription.length, 4000);
  assert.equal(context.focus, "");
  assert.equal(context.resume, "[email] [phone] Portfolio");
  const table = db.interviewSession;
  const original = table.create;
  t.after(() => {
    table.create = original;
  });
  table.create = async ({ data }) => data;
  const result = await startInterview(
    {
      user: { uid: "u" },
      body: {
        interviewType: "Mixed",
        targetRole: "Analyst",
        difficulty: "Easy",
        length: "quick",
        context,
      },
    },
    {
      status(code) {
        assert.equal(code, 201);
        return this;
      },
      json(body) {
        return body.session;
      },
    },
  );
  assert.equal(result.totalQuestions, 5);
  assert.match(result.questions[0].question, /SQL at Example Co/);
  assert.doesNotMatch(JSON.stringify(result), /Portfolio|jobDescription/);
});

test("the opening, probe and review receive the same context and return distinct communication and knowledge grades", async (t) => {
  process.env.GROQ_API_KEY = "";
  process.env.GEMINI_API_KEY = "mock";
  const context = interviewContext({
    company: "Test",
    focus: "Database design",
    resume: "Project A",
  });
  const args = ["Developer", "Easy", "Technical"];
  const inputs = [];
  const question = "How would you handle retries for project A?";
  const replies = [
    { questions: [{ question }] },
    {
      acknowledgment: "You mentioned keys.",
      question: "How do you prevent duplicate keys?",
    },
    {
      questionFeedback: [
        {
          questionId: 1,
          parts: [4, 2, 1],
          communication: 3,
          tip: "State the outcome.",
          feedback: "Good idea.",
          guidance: "Use a unique key.",
        },
        {
          questionId: 2,
          parts: [5, 3, 2],
          communication: 5,
          tip: "Ignored",
          feedback: "Passed",
          guidance: "Retry.",
        },
      ],
    },
  ];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    inputs.push(JSON.parse(JSON.parse(options.body).contents[0].parts[0].text));
    return Response.json({
      candidates: [
        { content: { parts: [{ text: JSON.stringify(replies.shift()) }] } },
      ],
    });
  });
  const first = await GenerateInterviewQuestions(...args, 1, context);
  const transcript = [
    {
      questionId: 1,
      question: first.questions[0].question,
      answer: "I use unique keys.",
    },
  ];
  const follow = await nextInterviewQuestion(
    ...args,
    transcript,
    false,
    context,
  );
  transcript.push({ questionId: 2, question: follow.question, answer: "pass" });
  const report = await EvaluateInterview(...args, transcript, context);
  assert.equal(inputs.length, 3);
  for (const input of inputs) assert.deepEqual(input.context, context);
  assert.equal(inputs[1].task, "probe");
  assert.equal(report.knowledgeScore, 40);
  assert.equal(report.communicationScore, 30);
  assert.equal(report.overallScore, 35);
  assert.equal(report.questionFeedback[0].tip, "State the outcome.");
  process.env.GEMINI_API_KEY = "";
});

test("only an exact retry can recover a completed review after a lost response", async (t) => {
  process.env.DATABASE_URL = "postgresql://localhost:1/test";
  const { default: db } = await import("../dist/src/config/prisma.js");
  const { completeInterview } = await import(
    "../dist/src/controllers/interview.controller.js"
  );
  const table = db.interviewSession;
  const original = table.findFirst;
  t.after(() => {
    table.findFirst = original;
  });
  const feedback = { overallScore: 70 };
  table.findFirst = async ({ where }) => {
    assert.deepEqual(where, { id: 42, firebaseUid: "u" });
    return {
      status: "COMPLETED",
      answers: [{ questionId: 1, answer: "original" }],
      feedback,
    };
  };
  const submit = (answer) =>
    completeInterview(
      {
        user: { uid: "u" },
        params: { id: "42" },
        body: { answers: [{ questionId: 1, answer }] },
      },
      {
        status(code) {
          this.code = code;
          return this;
        },
        json(body) {
          return this.code || body.evaluation;
        },
      },
    );
  assert.deepEqual(await submit("original"), feedback);
  assert.equal(await submit("different"), 409);
});

test("company sources are curated and quick HR covers practical preferences and goals", async () => {
  process.env.GROQ_API_KEY = process.env.GEMINI_API_KEY = "";
  for (const company of [
    "Amazon",
    "Deloitte",
    "Accenture",
    "EY",
    "TCS",
    "Cognizant",
  ]) {
    const context = interviewContext({ company });
    const { questions } = await GenerateInterviewQuestions(
      "Developer",
      "Easy",
      "HR",
      1,
      context,
    );
    assert.match(questions[0].source.url, /^https:\/\//);
    const transcript = [
      { questionId: 1, question: questions[0].question, answer: "pass" },
    ];
    for (const topic of [/relocat/i, /shift/i, /five years/i]) {
      const next = await nextInterviewQuestion(
        "Developer",
        "Medium",
        "HR",
        transcript,
        false,
        context,
      );
      assert.match(next.question, topic);
      transcript.push({
        questionId: next.id,
        question: next.question,
        answer: "pass",
      });
    }
  }
  const custom = await GenerateInterviewQuestions(
    "Analyst",
    "Easy",
    "HR",
    1,
    interviewContext({ company: "Custom Co" }),
  );
  assert.match(custom.questions[0].question, /Custom Co/);
  assert.equal(custom.questions[0].source, undefined);
});

test("grade before each follow-up, reuse saved grades and score only three answers out of ten", async (t) => {
  process.env.DATABASE_URL = "postgresql://localhost:1/test";
  process.env.GROQ_API_KEY = "";
  process.env.GEMINI_API_KEY = "mock";
  const { default: db } = await import("../dist/src/config/prisma.js");
  const { startInterview, advanceInterview, completeInterview } = await import(
    "../dist/src/controllers/interview.controller.js"
  );
  const table = db.interviewSession;
  let session;
  const original = {
    create: table.create,
    findFirst: table.findFirst,
    updateMany: table.updateMany,
    update: table.update,
  };
  t.after(() => {
    Object.assign(table, original);
    process.env.GEMINI_API_KEY = "";
  });
  table.create = async ({ data }) => (session = { id: 42, ...data });
  table.findFirst = async () => session;
  table.updateMany = async ({ data }) => {
    Object.assign(session, data);
    return { count: 1 };
  };
  table.update = async ({ data }) => Object.assign(session, data);
  const calls = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const input = JSON.parse(
      JSON.parse(options.body).contents[0].parts[0].text,
    );
    calls.push(input);
    const questionId = input.answers?.[0].questionId;
    const output = questionId
      ? {
          questionFeedback: [
            {
              questionId,
              parts: [
                [5, 3, 2],
                [1, 1, 0],
                [4, 2, 1],
              ][questionId - 1],
              communication: 3,
              tip: "Keep it concise.",
              feedback: "Reviewed.",
              guidance: "Give an example.",
            },
          ],
        }
      : {
          acknowledgment: "Let's explore that.",
          question: "What would you test in scenario " + calls.length + "?",
        };
    return Response.json({
      candidates: [{ content: { parts: [{ text: JSON.stringify(output) }] } }],
    });
  });
  const send = (handler, body) =>
    handler(
      { user: { uid: "u" }, params: { id: "42" }, body },
      {
        status(code) {
          this.code = code;
          return this;
        },
        json(data) {
          return { code: this.code ?? 200, ...data };
        },
      },
    );
  await send(startInterview, {
    targetRole: "Developer",
    difficulty: "Medium",
    interviewType: "Technical",
    context: { company: "TCS" },
  });
  const answers = [1, 2, 3].map((questionId) => ({
    questionId,
    answer: "Answer " + questionId,
  }));
  for (const answer of answers) {
    const result = await send(advanceInterview, answer);
    assert.equal(result.code, 200);
    await send(advanceInterview, answer);
  }
  assert.deepEqual(
    calls.map((c) => (c.answers ? "evaluate" : "follow")),
    ["evaluate", "follow", "evaluate", "follow", "evaluate", "follow"],
  );
  assert.deepEqual(
    calls.filter((c) => c.assessment).map((c) => c.assessment.score),
    [10, 2, 7],
  );
  assert.deepEqual(
    calls.map((c) => c.difficulty),
    ["Medium", "Hard", "Hard", "Medium", "Medium", "Medium"],
  );
  assert.equal(session.questions.length, 4);
  for (const invalid of [
    [],
    answers.slice(0, 2),
    [answers[0], answers[2]],
    [...answers, { questionId: 4, answer: " " }],
    [answers[0], answers[1], { ...answers[2], answer: "edited" }],
  ]) {
    assert.equal(
      (await send(completeInterview, { answers: invalid })).code,
      400,
    );
  }
  const result = await send(completeInterview, { answers });
  assert.equal(result.code, 200);
  assert.equal(result.session.totalQuestions, 10);
  assert.equal(result.session.answers.length, 3);
  assert.equal(result.evaluation.questionFeedback.length, 3);
  assert.equal(result.evaluation.overallScore, 63);
  assert.equal(result.evaluation.hosted, true);
  assert.equal(calls.length, 6);
  assert.match(result.session.answers[0].source.url, /reddit/);
});

test("a silent turn advances without entering the score and a final spoken draft is included", async (t) => {
  process.env.DATABASE_URL = "postgresql://localhost:1/test";
  process.env.GROQ_API_KEY = process.env.GEMINI_API_KEY = "";
  const { default: db } = await import("../dist/src/config/prisma.js");
  const { advanceInterview, completeInterview, transcribeInterviewAnswer } =
    await import("../dist/src/controllers/interview.controller.js");
  const table = db.interviewSession;
  const original = {
    findFirst: table.findFirst,
    updateMany: table.updateMany,
    update: table.update,
  };
  t.after(() => {
    Object.assign(table, original);
    process.env.GEMINI_API_KEY = "";
  });
  const session = {
    id: 3,
    status: "IN_PROGRESS",
    targetRole: "Developer",
    interviewType: "HR",
    difficulty: "Medium",
    totalQuestions: 10,
    questions: [{ id: 1, question: "What makes you a good fit?" }],
    answers: [],
  };
  table.findFirst = async ({ where }) =>
    where.firebaseUid === "u" ? session : null;
  table.updateMany = async ({ data }) => {
    Object.assign(session, data);
    return { count: 1 };
  };
  table.update = async ({ data }) => Object.assign(session, data);
  const run = (handler, body, uid = "u", type = "audio/webm") =>
    handler(
      {
        body,
        params: { id: "3", questionId: "2" },
        headers: { "content-type": type },
        user: { uid },
      },
      {
        status(code) {
          this.code = code;
          return this;
        },
        json(data) {
          return { code: this.code ?? 200, ...data };
        },
      },
    );
  assert.equal(
    (await run(advanceInterview, { questionId: 1, answer: "" })).code,
    400,
  );
  const next = await run(advanceInterview, {
    questionId: 1,
    answer: "",
    silent: true,
  });
  assert.equal(next.code, 200);
  assert.equal(next.questions[1].id, 2);
  const audio = Buffer.from("sample-audio");
  process.env.GEMINI_API_KEY = "mock";
  const calls = t.mock.method(globalThis, "fetch", async (_, options) => {
    const data = JSON.parse(options.body).contents[0].parts[0].inlineData;
    assert.deepEqual(data, {
      data: audio.toString("base64"),
      mimeType: "audio/webm",
    });
    return Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  transcript: "Yes, I can relocate within two weeks.",
                }),
              },
            ],
          },
        },
      ],
    });
  });
  assert.equal(
    (await run(transcribeInterviewAnswer, audio, "another")).code,
    409,
  );
  assert.equal(
    (await run(transcribeInterviewAnswer, audio, "u", "video/webm")).code,
    400,
  );
  const recovered = await run(transcribeInterviewAnswer, audio);
  assert.equal(recovered.transcript, "Yes, I can relocate within two weeks.");
  assert.equal(calls.mock.callCount(), 1);
  process.env.GEMINI_API_KEY = "";
  const done = await run(completeInterview, {
    answers: [{ questionId: 2, answer: recovered.transcript }],
  });
  assert.equal(done.code, 200);
  assert.equal(done.session.answers.length, 1);
  assert.equal(done.evaluation.questionFeedback[0].questionId, 2);
  assert.equal(
    done.evaluation.overallScore,
    done.evaluation.questionFeedback[0].score * 10,
  );
});

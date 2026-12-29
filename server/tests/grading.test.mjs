import test from "node:test";
import assert from "node:assert/strict";

process.env.GROQ_API_KEY = "";
process.env.GEMINI_API_KEY = "test-key";
process.env.DATABASE_URL = "postgresql://localhost:1/test";
const { EvaluateInterview, savedReview } =
  await import("../dist/src/services/api.service.js");
const { completeInterview, retryInterviewReview } =
  await import("../dist/src/controllers/interview.controller.js");
const { default: db } = await import("../dist/src/config/prisma.js");

const answer = (questionId) => ({
  questionId,
  question: "How would you verify the change?",
  answer: "I would check the logs because they record errors.",
});
const grade = (questionId) => ({
  questionId,
  parts: [4, 2, 1],
  communication: 4,
  tip: "Be specific.",
  feedback: "Good validation.",
  guidance: "Compare against a baseline.",
});
const reply = (...questionFeedback) =>
  Response.json({
    candidates: [
      { content: { parts: [{ text: JSON.stringify({ questionFeedback }) }] } },
    ],
  });
const run = (...ids) =>
  EvaluateInterview("Developer", "Easy", "Technical", ids.map(answer));
const user = { uid: "candidate" };
const params = { id: "15" };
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

test("a one-answer response numbered 1 belongs to the submitted Q4", async (t) => {
  const calls = t.mock.method(globalThis, "fetch", async () => reply(grade(1)));
  const result = await run(4);
  assert.equal(result.hosted, true);
  assert.equal(result.questionFeedback[0].questionId, 4);
  assert.equal(result.overallScore, 70);
  const [url, options] = calls.mock.calls[0].arguments;
  assert.ok(!url.includes("test-key"));
  const schema = JSON.parse(options.body).generationConfig.responseJsonSchema;
  assert.equal(schema.properties.questionFeedback.maxItems, 1);
});

test("out-of-order batches keep valid grades and isolate ambiguous or invalid ones", async (t) => {
  const warnings = t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async () =>
    reply(grade("5"), grade(2), grade(2), { ...grade(4), parts: [5, 4, 2] }),
  );
  const result = await run(2, 4, 5);
  assert.equal(result.hosted, false);
  assert.deepEqual(
    result.questionFeedback.map((f) => f.method),
    ["estimate", "estimate", "ai"],
  );
  assert.match(result.summary, /Q2, Q4\./);
  assert.deepEqual(
    warnings.mock.calls.map((call) => call.arguments[1].reason),
    ["unmatched_id", "invalid_rubric"],
  );
});

test("completion retries a failed final grade with only earlier estimates, skipping passes", async (t) => {
  const session = {
    id: 15,
    status: "IN_PROGRESS",
    totalQuestions: 5,
    targetRole: "Developer",
    difficulty: "Easy",
    interviewType: "Mixed",
    questions: [1, 2, 3, 4, 5].map((id) => ({
      id,
      question: answer(id).question,
      difficulty: id === 2 ? "Hard" : "Easy",
    })),
    answers: [
      { ...answer(1), grade: { ...grade(1), score: 7 }, hosted: true },
      { ...answer(2), hosted: false },
      { ...answer(3), answer: "pass" },
      { ...answer(4), hosted: false },
    ],
  };
  const table = db.interviewSession;
  const { findFirst, update } = table;
  t.after(() => Object.assign(table, { findFirst, update }));
  table.findFirst = async () => session;
  table.update = async ({ data }) => ({ ...session, ...data });
  const calls = [];
  const warnings = t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async (_, options) => {
    const input = JSON.parse(
      JSON.parse(options.body).contents[0].parts[0].text,
    );
    calls.push(input.answers);
    return calls.length === 1
      ? new Response("private details", { status: 429 })
      : reply(grade(5), grade(2), grade(4));
  });
  const res = response();
  await completeInterview(
    { user, params, body: { answers: [...session.answers, answer(5)] } },
    res,
  );
  assert.equal(res.code, 200);
  assert.deepEqual(
    calls.map((batch) => batch.map((a) => a.questionId)),
    [[5], [2, 4, 5]],
  );
  assert.equal(calls[1][0].difficulty, "Hard");
  assert.ok(!calls[1].some((a) => "grade" in a || "hosted" in a));
  assert.equal(res.body.evaluation.hosted, true);
  assert.equal(res.body.session.overallScore, 56);
  assert.equal(res.body.evaluation.questionFeedback[2].method, "pass");
  const log = JSON.stringify(warnings.mock.calls[0].arguments);
  assert.match(log, /http_429/);
  assert.doesNotMatch(log, /private details|check the logs|test-key/);
});

test("a saved mixed review retries only Q2, Q4, Q5 and preserves scores on failure", async (t) => {
  const answers = [1, 2, 3, 4, 5].map(answer);
  const feedback = {
    hosted: false,
    summary:
      "The AI was unavailable for Q2, Q4, Q5. Those answers use local estimates based on wording, reasoning and examples.",
    questionFeedback: answers.map(({ questionId }) => ({
      ...grade(questionId),
      score: 7,
    })),
  };
  const session = {
    answers,
    feedback,
    questions: [],
    targetRole: "Developer",
    difficulty: "Easy",
    interviewType: "Technical",
  };
  const methods = savedReview(feedback, answers).questionFeedback.map(
    (f) => f.method,
  );
  assert.deepEqual(methods, ["ai", "estimate", "ai", "estimate", "estimate"]);
  const table = db.interviewSession;
  const { findFirst, updateMany } = table;
  t.after(() => Object.assign(table, { findFirst, updateMany }));
  table.findFirst = t.mock.fn(async ({ where }) =>
    where.firebaseUid === user.uid ? session : null,
  );
  table.updateMany = t.mock.fn(async () => ({ count: 1 }));
  const calls = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("error", { status: 503 }),
  );
  t.mock.method(console, "warn", () => {});
  const req = { user, params, body: { answers: [answer(99)] } };
  const denied = response();
  await retryInterviewReview({ ...req, user: { uid: "someone-else" } }, denied);
  assert.equal(denied.code, 404);
  assert.equal(calls.mock.callCount(), 0);
  const failed = response();
  await retryInterviewReview(req, failed);
  assert.equal(failed.code, 503);
  assert.equal(table.updateMany.mock.callCount(), 0);
  calls.mock.mockImplementation(async () =>
    reply(grade(2), { ...grade(4), parts: [5, 3, 2] }, grade(5)),
  );
  const done = response();
  await retryInterviewReview(req, done);
  const options = calls.mock.calls[1].arguments[1];
  assert.deepEqual(
    JSON.parse(JSON.parse(options.body).contents[0].parts[0].text).answers.map(
      (a) => a.questionId,
    ),
    [2, 4, 5],
  );
  assert.equal(done.body.evaluation.overallScore, 76);
  const { where, data } = table.updateMany.mock.calls[0].arguments[0];
  assert.deepEqual(where, {
    id: 15,
    firebaseUid: user.uid,
    status: "COMPLETED",
    feedback: { equals: feedback },
  });
  assert.equal(data.feedback.hosted, true);
  assert.equal(data.overallScore, 76);
  assert.equal(data.answers, undefined);
  session.feedback = data.feedback;
  await retryInterviewReview(req, response());
  assert.equal(calls.mock.callCount(), 2);
});

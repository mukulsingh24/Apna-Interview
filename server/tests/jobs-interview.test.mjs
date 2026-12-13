import test from "node:test";
import assert from "node:assert/strict";
import { searchJobs } from "../dist/src/services/jobs.service.js";
import { GenerateInterviewQuestions } from "../dist/src/services/api.service.js";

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
  assert.equal(first.partial, true);
  assert.equal(first.jobs.length, 1);
  assert.equal(first.jobs[0].score, 100);
  assert.equal((await searchJobs("React")).jobs[0].score, 50);
  assert.equal((await searchJobs("")).jobs[0].score, null);
  assert.equal(request.mock.callCount(), 8);
});

test("offline interviews have unique sequential questions across all modes", async () => {
  process.env.GROQ_API_KEY = "";
  process.env.GEMINI_API_KEY = "";
  for (const mode of ["Technical", "Behavioral", "Mixed"]) {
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

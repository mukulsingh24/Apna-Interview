import assert from "node:assert/strict";
import test from "node:test";
import { searchJobs } from "../dist/src/services/jobs.service.js";

test("internships include employer-tagged roles and refresh after a minute", async (t) => {
  const now = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now });
  let generation = 1;
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url) => {
    if (url.includes("lever.co")) return Response.json([]);
    if (url.includes("/atlys")) {
      calls++;
      return Response.json({
        jobs: [
          {
            title: "Growth Fellowship",
            isListed: true,
            employmentType: "Intern",
            location: "Delhi",
            descriptionPlain: "Research",
            publishedAt: new Date(now).toISOString(),
            applyUrl:
              "https://jobs.ashbyhq.com/atlys/12345678-abcd-abcd-abcd-123456789abc/application",
          },
        ],
      });
    }
    if (url.includes("/rubrik/")) {
      const jobs = [
        "Software Intern",
        "Software Engineer",
        "International Sales",
        "Design Apprenticeship",
      ].map((title, i) => ({
        title,
        location: { name: "Bangalore" },
        content: "React",
        first_published: new Date(now + i).toISOString(),
        absolute_url:
          "https://www.rubrik.com/company/careers/departments/job." +
          i +
          "?gh_jid=" +
          i,
      }));
      return Response.json({ jobs: generation === 1 ? jobs : jobs.slice(1) });
    }
    return Response.json({ jobs: [] });
  });
  const query = { level: "Internship", location: "India", newest: true };
  const first = await searchJobs("React", query);
  assert.equal(first.total, 3);
  assert.equal(first.jobs[0].title, "Design Apprenticeship");
  assert.equal(first.jobs[0].score, 100);
  assert.equal((await searchJobs("", { role: "internships" })).total, 3);
  assert.equal(
    (await searchJobs("", { role: "software internship" })).total,
    1,
  );
  assert.equal((await searchJobs("", { ...query, company: "Atlys" })).total, 1);
  generation++;
  t.mock.timers.tick(59_999);
  assert.equal((await searchJobs("", query)).total, 3);
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  const refreshed = await Promise.all([
    searchJobs("", query),
    searchJobs("", query),
  ]);
  assert.equal(calls, 2);
  assert.equal(refreshed[0].total, 2);
  assert.equal(refreshed[1].updated, now + 60_000);
});

import { findSkills, extractKeywords } from "./ats.service.js";
import {
  boardRequests,
  remoteJobs,
  validListing,
  type Listing,
} from "./jobBoards.js";

type IndexedJob = Listing & { skills?: string[]; keywords?: string[] };
const ttl = 120_000;
async function refresh() {
  const batches = await Promise.allSettled(boardRequests());
  const unique = new Map<string, IndexedJob>();
  for (const batch of batches) {
    if (batch.status === "rejected") continue;
    for (const job of batch.value) {
      if (job.description && validListing(job)) unique.set(job.apply, job);
    }
  }
  if (!unique.size && batches.some((b) => b.status === "rejected"))
    throw new Error("No jobs available");
  return {
    jobs: [...unique.values()].sort(
      (a, b) => Date.parse(b.date) - Date.parse(a.date),
    ),
    partial: batches.some((b) => b.status === "rejected"),
    updated: Date.now(),
  };
}

let cached: Awaited<ReturnType<typeof refresh>> | undefined;
let loading: ReturnType<typeof refresh> | undefined;

function rank(jobs: IndexedJob[], resume: string) {
  const skills = new Set(findSkills(resume));
  const words = new Set(resume.toLowerCase().split(/[^a-z0-9+#]+/));
  return jobs.map((job) => {
    if (!resume) return { job, score: null, matched: [], missing: [] };
    const desired = (job.skills ??= findSkills(job.description));
    const keywords = (job.keywords ??= extractKeywords(job.description, [
      ...desired,
      job.company,
    ]));
    const matched = desired.filter((skill) => skills.has(skill));
    const terms = keywords.filter((term) => words.has(term));
    const weight = (desired.length ? 70 : 0) + (keywords.length ? 30 : 0);
    const score = weight
      ? Math.round(
          (100 *
            ((70 * matched.length) / (desired.length || 1) +
              (30 * terms.length) / (keywords.length || 1))) /
            weight,
        )
      : null;
    return {
      job,
      score,
      matched: [...matched, ...terms],
      missing: desired.filter((skill) => !skills.has(skill)),
    };
  });
}

function serialize({ job, ...match }: ReturnType<typeof rank>[number]) {
  const { skills, keywords, ...listing } = job;
  return { ...listing, ...match };
}

export type SearchOptions = {
  page?: number;
  refresh?: boolean;
  remote?: boolean;
  newest?: boolean;
  role?: string;
  location?: string;
  keyword?: string;
  mode?: string;
  type?: string;
  company?: string;
};

const normalize = (s: string) =>
  s.toLowerCase().replaceAll("bangalore", "bengaluru").trim();

export async function searchJobs(resume: string, opts: SearchOptions = {}) {
  const page = opts.page ?? 1;
  if (opts.remote) {
    const { jobs, total, pageSize } = await remoteJobs(
      opts.role,
      opts.location,
      page,
    );
    return {
      jobs: rank(jobs, resume).map(serialize),
      total,
      pageSize,
      updated: Date.now(),
      partial: false,
    };
  }
  if (!cached || Date.now() - cached.updated > ttl || opts.refresh) {
    loading ??= refresh().finally(() => {
      loading = undefined;
    });
    cached = await loading;
  }
  const { updated, partial } = cached;
  const all = cached.jobs.filter((j) => !j.expires || j.expires > Date.now());
  const choices = (key: "mode" | "type" | "company") =>
    [...new Set(all.map((j) => j[key]).filter(Boolean))].sort();
  const filters = {
    mode: choices("mode"),
    type: choices("type"),
    company: choices("company"),
  };
  const query = normalize(opts.role ?? "").split(/\s+/);
  const location = normalize(opts.location ?? "");
  const keyword = normalize(opts.keyword ?? "");
  const matches = all.filter(
    (j) =>
      (!opts.company || j.company === opts.company) &&
      (!opts.mode || j.mode === opts.mode) &&
      (!opts.type || j.type === opts.type) &&
      normalize(j.location).includes(location) &&
      query.every((word) =>
        normalize(j.title + " " + j.company).includes(word),
      ) &&
      (!keyword || normalize(j.description).includes(keyword)),
  );
  // Keep the newest opening from each employer ahead of its second opening, etc.
  if (!resume && !opts.newest && !opts.company) {
    const counts = new Map<string, number>();
    const positions = new Map(
      matches.map((j) => {
        const index = counts.get(j.company) ?? 0;
        counts.set(j.company, index + 1);
        return [j, index];
      }),
    );
    matches.sort((a, b) => positions.get(a)! - positions.get(b)!);
  }
  const pageSize = 20;
  const start = (page - 1) * pageSize;
  const results = rank(matches, resume);
  if (resume && !opts.newest)
    results.sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  return {
    jobs: results.slice(start, start + pageSize).map(serialize),
    total: results.length,
    pageSize,
    filters,
    partial,
    updated,
  };
}

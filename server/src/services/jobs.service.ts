import { findSkills, roleSignals, matchPoints } from "./ats.service.js";
import {
  boardRequests,
  remoteJobs,
  validListing,
  type Listing,
} from "./jobBoards.js";

type IndexedJob = Listing &
  Partial<ReturnType<typeof classify>> & {
    skills?: string[];
    keywords?: string[];
  };

export function classify(job: Listing) {
  const { title, description } = job;
  const internship =
    /\b(interns?|internships?|apprentice(?:ship)?s?|co[- ]op)\b/i.test(title) ||
    job.type === "Internship";
  const senior =
    /\b(senior|sr|staff|principal|head|lead|director|vp|manager|architect)\b/i.test(
      title,
    );
  const fresher =
    internship ||
    (!senior &&
      (/\b(new grad|freshers?|graduate|trainee|entry.level|junior|jr|campus|early career|engineer i|sde 1)\b/i.test(
        title,
      ) ||
        /\b(?:freshers?|new graduates?|no (?:prior )?experience|0\s*(?:[-–]|to)\s*[12]\s*years?|entry.level)\b/i.test(
          description,
        )));
  const technical =
    /\b(software|engineers?|engineering|developer|technician|sde|swe|programmer|technical|devops|data|product analyst|qa|machine learning|cybersecurity|security analyst|cloud|it support|research scientist|full.stack|frontend|backend|technology|database|systems|robotics|sre|computer vision|architect|ai researcher)\b/i.test(
      title,
    ) &&
    !/\b(recruiter|writer|editor|sales|marketing|talent|account executive)\b/i.test(
      title,
    );
  const mode =
    job.mode ||
    (/\bhybrid\b/i.test(title + " " + job.location)
      ? "Hybrid"
      : /\bremote\b/i.test(title + " " + job.location)
        ? "Remote"
        : /\bon[- ]?site\b/i.test(title + " " + job.location)
          ? "On-site"
          : "");
  return {
    mode,
    type: internship ? "Internship" : job.type,
    level: internship
      ? "Internship"
      : fresher
        ? "Fresher"
        : senior
          ? "Senior"
          : "",
    category: technical ? "Technical" : "Non-technical",
  };
}

const ttl = 60_000;
async function refresh() {
  const batches = await Promise.allSettled(boardRequests());
  const unique = new Map<string, IndexedJob>();
  for (const batch of batches) {
    if (batch.status === "rejected") continue;
    for (const job of batch.value) {
      if (job.description && validListing(job)) {
        const facts = classify(job);
        unique.set(job.apply, { ...job, ...facts });
      }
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
    if (!job.skills || !job.keywords)
      Object.assign(job, roleSignals(job.description));
    const desired = job.skills!;
    const keywords = job.keywords!;
    const matched = desired.filter((skill) => skills.has(skill));
    const terms = keywords.filter((term) => words.has(term));
    const points = matchPoints(
      desired.length,
      keywords.length,
      matched.length,
      terms.length,
    );
    const score =
      desired.length || keywords.length
        ? points.skillPoints + points.termPoints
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
  category?: string;
  level?: string;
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
  if (!cached || Date.now() - cached.updated >= ttl || opts.refresh) {
    loading ??= refresh().finally(() => {
      loading = undefined;
    });
    cached = await loading;
  }
  const { updated, partial } = cached;
  const now = Date.now();
  const all = cached.jobs.filter((j) => !j.expires || j.expires > now);
  const choices = (key: "mode" | "type" | "company") =>
    [...new Set(all.map((j) => j[key]).filter(Boolean))].sort();
  const filters = {
    mode: choices("mode"),
    type: choices("type"),
    company: choices("company"),
  };
  const words = normalize(opts.role ?? "")
    .replace(/\beditors\b/g, "editor")
    .replace(/\bjobs?\b/g, "")
    .trim()
    .split(/\s+/);
  const internTerm = /^intern(?:ship)?s?$/;
  const wantsInternship = words.some((word) => internTerm.test(word));
  const query = words.filter((word) => word && !internTerm.test(word));
  const location = normalize(opts.location ?? "");
  const keyword = normalize(opts.keyword ?? "");
  const matches = all.filter(
    (j) =>
      (!wantsInternship || j.level === "Internship") &&
      (!opts.level ||
        j.level === opts.level ||
        (opts.level === "Fresher" && j.level === "Internship")) &&
      (!opts.category || j.category === opts.category) &&
      (!opts.company || j.company === opts.company) &&
      (!opts.mode || j.mode === opts.mode) &&
      (!opts.type || j.type === opts.type) &&
      (!location ||
        normalize(j.location).includes(location) ||
        (location === "india" &&
          /\b(mumbai|pune|hyderabad|bengaluru|chennai|delhi|gurgaon|gurugram|noida|kolkata|ahmedabad)\b/.test(
            normalize(j.location),
          ))) &&
      query.every(
        (word) =>
          normalize(j.title + " " + j.company).includes(word) ||
          (word === "editor" && /\bediting\b/i.test(j.title)),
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
  // Only compute scores outside the visible page when they determine order.
  const results =
    resume && !opts.newest
      ? rank(matches, resume)
          .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
          .slice(start, start + pageSize)
      : rank(matches.slice(start, start + pageSize), resume);
  return {
    jobs: results.map(serialize),
    total: matches.length,
    pageSize,
    filters,
    partial,
    updated,
  };
}

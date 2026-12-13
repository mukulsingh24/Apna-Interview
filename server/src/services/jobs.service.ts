import { findSkills, extractKeywords } from "./ats.service.js";

const boards = {
  sarvam: "Sarvam",
  notion: "Notion",
  linear: "Linear",
  supabase: "Supabase",
  posthog: "PostHog",
  replit: "Replit",
  hackerone: "HackerOne",
  vapi: "Vapi",
};

type Posting = {
  isListed: boolean;
  title: string;
  location: string;
  secondaryLocations?: { location: string }[];
  address?: { postalAddress?: { addressCountry?: string } };
  workplaceType: string;
  employmentType: string;
  publishedAt: string;
  descriptionPlain: string;
  applyUrl: string;
};

async function loadBoard([slug, company]: [string, string]) {
  const response = await fetch(
    "https://api.ashbyhq.com/posting-api/job-board/" + slug,
    {
      signal: AbortSignal.timeout(8500),
    },
  );
  if (!response.ok) throw new Error("Job board unavailable");
  const data: { jobs: Posting[] } = await response.json();
  return data.jobs.flatMap((post) => {
    if (
      !post.isListed ||
      !post.title ||
      !post.descriptionPlain ||
      !URL.canParse(post.applyUrl)
    )
      return [];
    const url = new URL(post.applyUrl);
    if (
      url.origin !== "https://jobs.ashbyhq.com" ||
      url.pathname.split("/")[1]?.toLowerCase() !== slug ||
      !/^\/[^/]+\/[a-f0-9-]{36}\/application$/i.test(url.pathname)
    )
      return [];
    const description = post.descriptionPlain.trim();
    const skills = findSkills(description);
    const keywords = extractKeywords(description, [...skills, company]);
    const places = [
      post.location,
      ...(post.secondaryLocations ?? []).map((place) => place.location),
    ];
    const country = post.address?.postalAddress?.addressCountry;
    if (country && !post.location?.includes(country)) places.push(country);
    return [
      {
        company,
        title: post.title,
        location: [...new Set(places.filter(Boolean))].join(" ? "),
        mode: post.workplaceType === "OnSite" ? "On-site" : post.workplaceType,
        type: post.employmentType?.replace(/([a-z])([A-Z])/g, "$1 $2"),
        date: post.publishedAt,
        description,
        apply: url.origin + url.pathname,
        skills,
        keywords,
      },
    ];
  });
}

async function refresh() {
  const batches = await Promise.allSettled(
    Object.entries(boards).map(loadBoard),
  );
  const jobs = batches.flatMap((batch) =>
    batch.status === "fulfilled" ? batch.value : [],
  );
  if (batches.every((batch) => batch.status === "rejected"))
    throw new Error("Boards unavailable");
  return {
    jobs,
    partial: batches.some((batch) => batch.status === "rejected"),
    updated: Date.now(),
  };
}

let cached: Awaited<ReturnType<typeof refresh>> | undefined;
let loading: ReturnType<typeof refresh> | undefined;
export async function searchJobs(resume: string) {
  if (!cached || Date.now() - cached.updated > 300000) {
    loading ??= refresh().finally(() => {
      loading = undefined;
    });
    cached = await loading;
  }
  const skills = new Set(findSkills(resume));
  const words = new Set(resume.toLowerCase().split(/[^a-z0-9+#]+/));
  const jobs = cached.jobs.map(({ skills: desired, keywords, ...job }) => {
    const matched = desired.filter((skill) => skills.has(skill));
    const terms = keywords.filter((term) => words.has(term));
    const weight = (desired.length ? 70 : 0) + (keywords.length ? 30 : 0);
    const score =
      resume && weight
        ? Math.round(
            (100 *
              ((70 * matched.length) / (desired.length || 1) +
                (30 * terms.length) / (keywords.length || 1))) /
              weight,
          )
        : null;
    return {
      ...job,
      score,
      matched: [...matched, ...terms],
      missing: desired.filter((skill) => !skills.has(skill)),
    };
  });
  return { ...cached, jobs };
}

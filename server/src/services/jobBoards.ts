import { decodeHTML } from "entities";

const ashby = {
  atlys: "Atlys",
  zapier: "Zapier",
  lovable: "Lovable",
  granola: "Granola",
  runpod: "Runpod",
  synthesia: "Synthesia",
  sarvam: "Sarvam",
  notion: "Notion",
  linear: "Linear",
  supabase: "Supabase",
  posthog: "PostHog",
  replit: "Replit",
  hackerone: "HackerOne",
  vapi: "Vapi",
  elevenlabs: "ElevenLabs",
  perplexity: "Perplexity",
  ramp: "Ramp",
  openai: "OpenAI",
};
const greenhouse = {
  rubrik: "Rubrik",
  slice: "slice",
  groww: "Groww",
  canonical: "Canonical",
  gitlab: "GitLab",
  grafanalabs: "Grafana Labs",
  reddit: "Reddit",
  twilio: "Twilio",
  figma: "Figma",
  cloudflare: "Cloudflare",
  stripe: "Stripe",
  airbnb: "Airbnb",
  mongodb: "MongoDB",
  coinbase: "Coinbase",
  databricks: "Databricks",
};
const lever = {
  cred: "CRED",
  paytm: "Paytm",
  coupa: "Coupa",
  fampay: "FamPay",
  zeta: "Zeta",
};
const customBoards: Record<string, [string, string]> = {
  rubrik: ["www.rubrik.com", "/company/careers/departments/job."],
  slice: ["slice.careers", "/careers-listing"],
  stripe: ["stripe.com", "/jobs/search"],
  airbnb: ["careers.airbnb.com", "/positions/"],
  mongodb: ["www.mongodb.com", "/careers/job/"],
  coinbase: ["www.coinbase.com", "/careers/positions/"],
  databricks: ["databricks.com", "/company/careers/open-positions/job"],
};

export type Listing = {
  company: string;
  title: string;
  location: string;
  mode: string;
  type: string;
  date: string;
  description: string;
  apply: string;
  source: "Ashby" | "Greenhouse" | "Lever" | "Himalayas";
  expires?: number;
};

// Validate links at both ingestion and history writes. Never fetch a client-supplied URL.
export function validListing(
  job: Pick<Listing, "company" | "title" | "location" | "source" | "apply">,
) {
  const { apply, source, company, title, location } = job;
  if (
    ![company, title, location, apply].every(
      (x) => typeof x === "string" && x.trim() && x.length <= 1000,
    ) ||
    !URL.canParse(apply)
  )
    return false;
  const url = new URL(apply);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.hash
  )
    return false;
  const { hostname, pathname, searchParams } = url;
  if (source === "Himalayas")
    return (
      hostname === "himalayas.app" &&
      /^\/companies\/[\w-]+\/jobs\/[\w-]+\/?$/.test(pathname) &&
      url.search === "?utm_source=api"
    );
  const boards =
    source === "Ashby"
      ? ashby
      : source === "Greenhouse"
        ? greenhouse
        : source === "Lever"
          ? lever
          : {};
  const slug = Object.entries(boards).find(([, name]) => name === company)?.[0];
  if (!slug) return false;
  if (source === "Greenhouse") {
    const custom = customBoards[slug];
    if (custom && hostname === custom[0] && pathname.startsWith(custom[1]))
      return /^\d+$/.test(searchParams.get("gh_jid") ?? "");
    return (
      [
        "job-boards.greenhouse.io",
        "job-boards.eu.greenhouse.io",
        "boards.greenhouse.io",
      ].includes(hostname) &&
      new RegExp("^/" + slug + "/jobs/\\d+$", "i").test(pathname)
    );
  }
  const isAshby = source === "Ashby";
  return (
    hostname === (isAshby ? "jobs.ashbyhq.com" : "jobs.lever.co") &&
    new RegExp(
      "^/" +
        slug +
        "/[a-f0-9-]{36}/" +
        (isAshby ? "application" : "apply") +
        "$",
      "i",
    ).test(pathname)
  );
}

function plain(html: string) {
  return decodeHTML(
    decodeHTML(html)
      .replace(/<\/?(?:p|div|li|br|h\d)\b[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/\n\s*\n/g, "\n\n")
    .trim();
}

function places(values: string[]) {
  return (
    [...new Set(values.filter(Boolean))].join(", ") || "Location unspecified"
  );
}

function jobType(value = "") {
  if (/full[ -]?time/i.test(value)) return "Full time";
  if (/part[ -]?time/i.test(value)) return "Part time";
  if (/intern/i.test(value)) return "Internship";
  if (/contract/i.test(value)) return "Contract";
  return value;
}

async function read<T>(url: string, timeout = 9_000): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error("Job board unavailable");
  return response.json();
}

type AshbyJob = {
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

async function loadAshby([slug, company]: [string, string]): Promise<
  Listing[]
> {
  const { jobs } = await read<{ jobs: AshbyJob[] }>(
    "https://api.ashbyhq.com/posting-api/job-board/" + slug,
  );
  return jobs
    .filter((p) => p.isListed && p.descriptionPlain)
    .map((p) => ({
      source: "Ashby",
      company,
      title: p.title,
      location: places([
        p.location,
        ...(p.secondaryLocations ?? []).map((l) => l.location),
        p.address?.postalAddress?.addressCountry ?? "",
      ]),
      mode: p.workplaceType === "OnSite" ? "On-site" : p.workplaceType || "",
      type: jobType(p.employmentType),
      date: p.publishedAt,
      description: p.descriptionPlain.trim(),
      apply: p.applyUrl,
    }));
}

type GreenhouseJob = {
  title: string;
  location?: { name: string };
  content: string;
  absolute_url: string;
  first_published: string;
  updated_at: string;
  application_deadline?: string;
};

async function loadGreenhouse([slug, company]: [string, string]): Promise<
  Listing[]
> {
  const { jobs } = await read<{ jobs: GreenhouseJob[] }>(
    "https://boards-api.greenhouse.io/v1/boards/" + slug + "/jobs?content=true",
  );
  return jobs
    .filter((p) => p.content)
    .map((p) => {
      const location = p.location?.name || "Location unspecified";
      return {
        source: "Greenhouse",
        company,
        title: p.title,
        location,
        mode: /\bremote\b/i.test(location)
          ? "Remote"
          : /\bhybrid\b/i.test(location)
            ? "Hybrid"
            : "",
        type: "",
        date: p.first_published || p.updated_at,
        description: plain(p.content),
        apply: p.absolute_url,
        expires: Date.parse(p.application_deadline || "") || undefined,
      };
    });
}

type LeverJob = {
  text: string;
  categories: { location: string; allLocations?: string[]; commitment: string };
  workplaceType: string;
  createdAt: number;
  descriptionPlain: string;
  additionalPlain: string;
  lists?: { text: string; content: string }[];
  applyUrl: string;
  country?: string;
};

async function loadLever([slug, company]: [string, string]): Promise<
  Listing[]
> {
  const jobs = await read<LeverJob[]>(
    "https://api.lever.co/v0/postings/" + slug + "?mode=json",
    15_000,
  );
  return jobs
    .filter((p) => p.text && p.categories && Number.isFinite(p.createdAt))
    .map((p) => ({
      source: "Lever",
      company,
      title: p.text,
      location: places([
        p.categories.location,
        ...(p.categories.allLocations ?? []),
        p.country === "IN" ? "India" : (p.country ?? ""),
      ]),
      mode:
        (
          { onsite: "On-site", hybrid: "Hybrid", remote: "Remote" } as Record<
            string,
            string
          >
        )[p.workplaceType] ?? "",
      type: jobType(p.categories.commitment),
      date: new Date(p.createdAt).toISOString(),
      description: [
        p.descriptionPlain,
        ...(p.lists ?? []).map((l) => l.text + "\n" + plain(l.content)),
        p.additionalPlain,
      ]
        .filter(Boolean)
        .join("\n\n"),
      apply: p.applyUrl,
    }));
}

type RemoteJob = {
  title: string;
  companyName: string;
  locationRestrictions: string[];
  employmentType: string;
  description: string;
  pubDate: number;
  expiryDate: number;
  applicationLink: string;
};

export async function remoteJobs(q = "", country = "", page = 1) {
  const params = new URLSearchParams({ sort: "recent", page: String(page) });
  if (q) params.set("q", q);
  if (country) params.set("country", country);
  const data = await read<{
    jobs: RemoteJob[];
    totalCount: number;
    limit: number;
  }>("https://himalayas.app/jobs/api/search?" + params);
  const jobs = data.jobs
    .filter((p) => p.expiryDate * 1000 > Date.now() && p.description)
    .map((p): Listing => ({
      source: "Himalayas",
      title: p.title,
      company: p.companyName,
      location: p.locationRestrictions?.length
        ? places(p.locationRestrictions)
        : "Worldwide",
      mode: "Remote",
      type: jobType(p.employmentType),
      date: new Date(p.pubDate * 1000).toISOString(),
      expires: p.expiryDate * 1000,
      description: plain(p.description),
      apply: p.applicationLink,
    }));
  return {
    jobs: jobs.filter(validListing),
    total: data.totalCount,
    pageSize: data.limit,
  };
}

export function boardRequests() {
  return [
    ...Object.entries(lever).map(loadLever),
    ...Object.entries(ashby).map(loadAshby),
    ...Object.entries(greenhouse).map(loadGreenhouse),
    remoteJobs().then((data) => data.jobs),
  ];
}

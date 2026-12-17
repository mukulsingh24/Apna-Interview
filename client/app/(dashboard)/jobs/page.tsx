"use client";

import { useContext, useEffect, useRef, useState } from "react";
import {
  FiArrowUpRight,
  FiBriefcase,
  FiRefreshCw,
  FiFileText,
  FiMapPin,
  FiClock,
  FiChevronLeft,
  FiChevronRight,
  FiCalendar,
  FiLayers,
} from "react-icons/fi";
import { auth } from "@/app/firebase/firebase";
import { ResumeContext } from "@/components/dashboard/ResumeContext";
import ResumeUpload from "@/components/dashboard/ResumeUpload";

import {
  ApplicationStatus,
  formatLocation,
  recordOpening,
  type Application,
} from "@/components/dashboard/ApplicationStatus";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Job = {
  level?: string;
  category?: string;
  source: string;
  title: string;
  company: string;
  location: string;
  mode: string;
  type: string;
  description: string;
  apply: string;
  date: string;
  matched: string[];
  missing: string[];
  score: number | null;
};
function JobFacts({ job, compact = false }: { job: Job; compact?: boolean }) {
  return (
    <span className="job-facts">
      <span className="job-location">
        <FiMapPin aria-hidden />
        <span className={compact ? "line-clamp-2" : undefined}>
          {formatLocation(job.location)}
        </span>
      </span>
      {job.mode && <span className="job-tag">{job.mode}</span>}
      {job.type && <span className="job-tag">{job.type}</span>}
      {job.level && job.type !== job.level && (
        <span className="job-tag">{job.level}</span>
      )}
      {job.category && <span className="job-tag">{job.category}</span>}
      {compact && <span className="text-xs font-medium">{job.source}</span>}
    </span>
  );
}

type Feed = {
  jobs: Job[];
  updated: number;
  partial: boolean;
  total: number;
  pageSize: number;
  filters?: Record<"mode" | "type" | "company", string[]>;
};
const initial = {
  category: "",
  level: "",
  keyword: "",
  role: "",
  location: "",
  mode: "",
  type: "",
  company: "",
};

export default function Jobs() {
  const { resume, setResume, profile, setDescription } =
    useContext(ResumeContext);
  const router = useRouter();
  const ranking = resume || profile.skills.join(" ");
  const [directoryCount, setDirectoryCount] = useState<number>();

  const [filters, setFilters] = useState(initial);
  const [feed, setFeed] = useState<Feed>();
  const [error, setError] = useState("");
  const [version, refresh] = useState(0);
  const [upload, showUpload] = useState(false);
  const [selected, select] = useState("");
  const [page, setPage] = useState(1);
  const [remote, setRemote] = useState(false);
  const [newest, setNewest] = useState(false);
  const [busy, setBusy] = useState(true);
  const force = useRef(false);
  const role = filters.role
    .replace(/\beditors\b/gi, "editor")
    .replace(/\bjobs?\b/gi, "")
    .trim();
  const linkedIn = new URLSearchParams({
    keywords: [filters.role, filters.keyword].filter(Boolean).join(" "),
    location: filters.location || "India",
  });
  if (filters.mode || remote)
    linkedIn.set(
      "f_WT",
      remote || filters.mode === "Remote"
        ? "2"
        : filters.mode === "Hybrid"
          ? "3"
          : "1",
    );
  if (filters.level === "Fresher") linkedIn.set("f_E", "1,2");
  useEffect(() => {
    if (remote || !role) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        const response = await fetch(
          process.env.NEXT_PUBLIC_API_URL + "/api/job-match/search",
          {
            method: "POST",
            signal: controller.signal,
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              role,
              remote: true,
              location: filters.location,
            }),
          },
        );
        if (response.ok && !controller.signal.aborted)
          setDirectoryCount((await response.json()).total);
      } catch {
        /* The remote directory is optional. */
      }
    }, 600);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [role, remote, filters.location]);
  const [applications, setApplications] = useState<Record<string, Application>>(
    {},
  );
  const [trackingErrors, setTrackingErrors] = useState<Set<string>>(new Set());

  useEffect(() => {
    const controller = new AbortController();
    async function loadHistory() {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(
        process.env.NEXT_PUBLIC_API_URL + "/api/job-match/applications",
        {
          headers: { Authorization: "Bearer " + token },
          signal: controller.signal,
        },
      );
      if (!response.ok) return;
      const { applications }: { applications: Application[] } =
        await response.json();
      if (!controller.signal.aborted) {
        const history = Object.fromEntries(
          applications.map((item) => [item.apply, item]),
        );
        setApplications((current) => ({ ...history, ...current }));
      }
    }
    void loadHistory().catch(() => {
      /* History is optional while browsing jobs. */
    });
    return () => controller.abort();
  }, []);

  function remember(item: Application) {
    setApplications((prev) => ({ ...prev, [item.apply]: item }));
    setTrackingErrors((prev) => {
      const next = new Set(prev);
      next.delete(item.apply);
      return next;
    });
  }
  async function track(job: Job) {
    try {
      remember(await recordOpening(job));
    } catch {
      setTrackingErrors((prev) => new Set(prev).add(job.apply));
    }
  }

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") refresh((v) => v + 1);
    }, 120_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError("");
      setBusy(true);
      const refresh = force.current;
      force.current = false;
      try {
        const token = await auth.currentUser?.getIdToken();
        const response = await fetch(
          process.env.NEXT_PUBLIC_API_URL + "/api/job-match/search",
          {
            method: "POST",
            signal: controller.signal,
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              resumeText: ranking,
              ...filters,
              role,
              page,
              remote,
              newest,
              refresh,
            }),
          },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.message || "Could not load jobs.");
        if (!controller.signal.aborted) {
          setFeed(data);
          if (page > 1 && page > Math.ceil(data.total / data.pageSize))
            setPage(Math.max(1, Math.ceil(data.total / data.pageSize)));
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setError(e instanceof Error ? e.message : "Unable to load jobs.");
          setFeed(undefined);
        }
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    const id = window.setTimeout(load, force.current ? 0 : 350);
    return () => {
      window.clearTimeout(id);
      controller.abort();
    };
  }, [ranking, role, version, filters, page, remote, newest]);

  const results = feed?.jobs ?? [];
  const job = results.find((j) => j.apply === selected) ?? results[0];
  function change(key: keyof typeof filters, value: string) {
    if (key === "role" || key === "location") setDirectoryCount(undefined);
    setFilters({ ...filters, [key]: value });
    select("");
    setPage(1);
  }

  return (
    <main className="studio-content px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
      <header className="banner">
        <p>
          <FiBriefcase /> Find jobs
        </p>
        <h1>Find your next role</h1>
        <span>
          Browse Ashby, Greenhouse and Lever openings alongside recent remote
          jobs from{" "}
          <a
            href="https://himalayas.app"
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Himalayas
          </a>
          .
        </span>
      </header>
      <div className="panel my-5 p-5">
        <div className="mb-4 flex flex-wrap gap-2">
          {[
            "Job boards",
            "Remote directory" +
              (!remote && role && directoryCount !== undefined
                ? " · " + directoryCount.toLocaleString()
                : ""),
          ].map((label, i) => (
            <button
              className="filter-chip"
              key={label}
              aria-pressed={remote === Boolean(i)}
              onClick={() => {
                setRemote(Boolean(i));
                setFilters({
                  ...initial,
                  role: filters.role,
                  location: filters.location,
                });
                select("");
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
          <a
            className="filter-chip inline-flex items-center gap-2 sm:ml-auto"
            href={"https://www.linkedin.com/jobs/search/?" + linkedIn}
            target="_blank"
            rel="noopener noreferrer"
          >
            Search LinkedIn <FiArrowUpRight />
          </a>
        </div>
        <form
          className={
            remote
              ? "grid gap-3 sm:grid-cols-2"
              : "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          }
          onSubmit={(e) => e.preventDefault()}
        >
          {(["role", "location", "keyword"] as const)
            .filter((key) => !remote || key !== "keyword")
            .map((key) => (
              <label key={key}>
                {
                  {
                    role: remote ? "Search remote jobs" : "Role or company",
                    location: remote ? "Country" : "Location",
                    keyword: "Skill or keyword",
                  }[key]
                }
                <input
                  placeholder={
                    {
                      role: "Editor, software engineer…",
                      location: remote ? "India" : "City or country",
                      keyword: "Python",
                    }[key]
                  }
                  maxLength={200}
                  value={filters[key]}
                  onChange={(e) => change(key, e.target.value)}
                />
              </label>
            ))}
          {!remote &&
            (["level", "category", "mode", "type", "company"] as const).map(
              (key) => (
                <label key={key}>
                  {
                    {
                      level: "Experience",
                      category: "Field",
                      mode: "Workplace",
                      type: "Job type",
                      company: "Employer",
                    }[key]
                  }
                  <select
                    value={filters[key]}
                    onChange={(e) => change(key, e.target.value)}
                  >
                    <option value="">All</option>
                    {(key === "level"
                      ? ["Fresher", "Internship", "Senior"]
                      : key === "category"
                        ? ["Technical", "Non-technical"]
                        : key === "mode"
                          ? ["Remote", "Hybrid", "On-site"]
                          : (feed?.filters?.[key] ?? [])
                    ).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              ),
            )}
        </form>
        {!remote && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {profile.targetRole && (
              <button
                className="filter-chip"
                aria-pressed={filters.role === profile.targetRole}
                onClick={() =>
                  change(
                    "role",
                    filters.role === profile.targetRole
                      ? ""
                      : profile.targetRole,
                  )
                }
              >
                {profile.targetRole}
              </button>
            )}
            {(
              [
                ["location", "India"],
                ["level", "Fresher"],
                ["level", "Internship"],
                ["mode", "Remote"],
                ["mode", "Hybrid"],
                ["category", "Technical"],
                ["category", "Non-technical"],
              ] as const
            ).map(([k, v]) => (
              <button
                key={v}
                className="filter-chip"
                aria-pressed={filters[k] === v}
                onClick={() => change(k, filters[k] === v ? "" : v)}
              >
                {v}
              </button>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-ink-soft">
          {remote
            ? "The full Himalayas directory searches by role and country."
            : "Field and experience are estimated from listings. Try the remote directory for a wider keyword search."}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4 text-sm font-semibold">
          <button className="action" onClick={() => showUpload(!upload)}>
            <FiFileText />
            {upload
              ? "Close upload"
              : resume
                ? "Change resume"
                : "Upload resume for matches"}
          </button>
          {resume && (
            <button
              onClick={() => {
                setResume("");
                setPage(1);
              }}
            >
              Clear resume
            </button>
          )}
          <button
            onClick={() => {
              setFilters(initial);
              setDirectoryCount(undefined);
              select("");
              setPage(1);
            }}
          >
            Reset filters
          </button>
          <button
            className="flex items-center gap-2 text-primary-dark sm:ml-auto"
            disabled={busy}
            onClick={() => {
              force.current = true;
              refresh((v) => v + 1);
            }}
          >
            <FiRefreshCw className={busy ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
        {upload && (
          <div className="mt-5">
            <ResumeUpload
              onAnalysisComplete={() => {
                showUpload(false);
                setPage(1);
              }}
            />
          </div>
        )}
        {ranking && (
          <p className="mt-4 text-sm text-slate-600">
            Matching against {resume ? "your resume" : "your profile skills"}.
            Named skills count for 80% and role terms for 20%. A single
            available category counts for 100%.
          </p>
        )}
      </div>
      <div className="my-5 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
        <div
          role="status"
          className="flex flex-wrap items-center gap-x-5 gap-y-1.5"
        >
          {error ? (
            <span className="text-red-700">{error}</span>
          ) : busy ? (
            "Checking job boards…"
          ) : (
            feed && (
              <>
                <strong className="text-base text-ink">
                  {feed.total.toLocaleString()}{" "}
                  {feed.total === 1 ? "opening" : "openings"}
                </strong>
                {feed.filters && (
                  <span className="inline-flex items-center gap-1.5">
                    <FiLayers />
                    {feed.filters.company.length} employers in feed
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <FiClock />
                  Checked{" "}
                  {new Date(feed.updated).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                {feed.partial && (
                  <span className="text-amber-800">
                    Some boards are temporarily unavailable.
                  </span>
                )}
              </>
            )
          )}
        </div>
        {!remote && (
          <select
            aria-label="Sort openings"
            className="max-w-48 rounded-xl border border-border bg-white px-3 py-2 font-semibold text-ink sm:ml-auto"
            value={String(newest)}
            onChange={(e) => {
              setNewest(e.target.value === "true");
              setPage(1);
              select("");
            }}
          >
            <option value="false">
              {ranking ? "Best matches" : "Employer mix"}
            </option>
            <option value="true">Newest first</option>
          </select>
        )}
        {feed && (page > 1 || feed.total > feed.pageSize) && (
          <div className="pagination flex items-center gap-3 font-semibold">
            <button
              className="disabled:opacity-40"
              disabled={busy || page === 1}
              onClick={() => {
                select("");
                setPage(page - 1);
              }}
            >
              <FiChevronLeft /> Previous
            </button>
            <span>
              Page {page} of{" "}
              {Math.max(page, Math.ceil(feed.total / feed.pageSize))}
            </span>
            <button
              className="disabled:opacity-40"
              disabled={busy || page * feed.pageSize >= feed.total}
              onClick={() => {
                select("");
                setPage(page + 1);
              }}
            >
              Next <FiChevronRight />
            </button>
          </div>
        )}
      </div>
      {busy && !feed && (
        <div className="grid gap-4 md:grid-cols-[2fr_3fr]" aria-hidden>
          <div className="grid gap-3">
            {[1, 2, 3].map((i) => (
              <div className="panel h-32 animate-pulse p-6" key={i}>
                <div className="h-3 w-1/4 rounded bg-primary-soft" />
                <div className="mt-3 h-4 w-3/4 rounded bg-slate-100" />
                <div className="mt-3 h-3 w-1/2 rounded bg-slate-100" />
              </div>
            ))}
          </div>
          <div className="panel hidden animate-pulse p-8 md:block">
            <div className="h-4 w-1/3 rounded bg-primary-soft" />
            <div className="my-6 h-8 w-3/4 rounded bg-slate-100" />
            <div className="h-12 w-40 rounded-xl bg-primary-soft" />
            <div className="mt-10 h-36 rounded bg-slate-50" />
          </div>
        </div>
      )}
      {feed && !job && !busy && (
        <div className="panel px-5 py-12 text-center">
          <FiBriefcase className="mx-auto mb-3 text-2xl text-primary-dark" />
          <h2 className="text-lg font-bold">No matching openings</h2>
          <p className="mt-2 text-sm text-ink-soft">
            Try a broader role or location, or reset the filters.
          </p>
          {!remote && role && (
            <button
              className="action mt-5"
              onClick={() => {
                setRemote(true);
                setFilters({ ...initial, role, location: filters.location });
                setPage(1);
                select("");
              }}
            >
              Search remote jobs{" "}
              {directoryCount
                ? "(" + directoryCount.toLocaleString() + ")"
                : ""}
            </button>
          )}
        </div>
      )}
      {job && (
        <div className="grid items-start gap-5 md:grid-cols-[minmax(270px,2fr)_minmax(0,3fr)]">
          <div
            key={page}
            className="job-list scrollbar-thin grid max-h-[55dvh] gap-3 overflow-y-auto pr-2 md:sticky md:top-24 md:max-h-[calc(100dvh-8rem)]"
          >
            {results.map((j) => (
              <button
                key={j.apply}
                aria-pressed={j === job}
                className="listing"
                onClick={() => {
                  select(j.apply);
                  const target = document.getElementById("details");
                  if (
                    window.innerWidth < 768 ||
                    (target && target.getBoundingClientRect().top < 0)
                  )
                    target?.scrollIntoView({ block: "start" });
                }}
              >
                <span className="flex justify-between gap-2 text-sm font-bold text-primary-dark">
                  {j.company}
                  {j.score !== null && (
                    <span className="shrink-0 rounded-full bg-primary-soft px-2.5 py-1 text-xs">
                      {j.score}% match
                    </span>
                  )}
                </span>
                <strong className="mt-1.5 mb-2 block font-display leading-snug">
                  {j.title}
                </strong>
                {applications[j.apply]?.appliedAt && (
                  <span className="block text-xs font-bold text-emerald-700">
                    Apply clicked
                  </span>
                )}
                <JobFacts job={j} compact />
              </button>
            ))}
          </div>
          <article
            id="details"
            className="panel min-w-0 scroll-mt-24 p-5 sm:p-8"
          >
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-soft">
              <strong className="text-primary-dark">{job.company}</strong>
              <span className="inline-flex items-center gap-1.5">
                <FiCalendar />
                {new Date(job.date).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium sm:ml-auto">
                via{" "}
                {job.source === "Himalayas" ? (
                  <a
                    className="underline"
                    href={job.apply}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Himalayas
                  </a>
                ) : (
                  job.source
                )}
              </span>
            </div>
            <h2 className="mt-4 mb-3 text-balance text-2xl font-bold leading-tight sm:text-3xl">
              {job.title}
            </h2>
            <JobFacts job={job} />
            <a
              className="action my-6 max-sm:w-full"
              onClick={() => void track(job)}
              onAuxClick={(e) => {
                if (e.button === 1) void track(job);
              }}
              href={job.apply}
              target="_blank"
              rel="noopener noreferrer"
            >
              Apply at {job.company} <FiArrowUpRight />
            </a>
            <button
              className="filter-chip sm:ml-3"
              onClick={() => {
                setDescription(job.description.slice(0, 40000));
                router.push("/job-match");
              }}
            >
              Compare resume
            </button>
            <p className="mb-4 text-xs text-ink-soft">
              {new URL(job.apply).hostname} · Apply opens the listing and adds
              it to Activity. Complete the application on the external site.
            </p>
            {trackingErrors.has(job.apply) ? (
              <p className="mb-4 text-sm text-red-700" role="alert">
                Couldn’t save this opening to Activity.{" "}
                <button className="underline" onClick={() => void track(job)}>
                  Retry
                </button>
              </p>
            ) : (
              applications[job.apply] && (
                <div className="mb-5">
                  <ApplicationStatus
                    key={job.apply}
                    item={applications[job.apply]}
                    onChange={remember}
                  />
                  <Link className="text-sm underline" href="/history">
                    View in Activity
                  </Link>
                </div>
              )
            )}
            {job.score !== null && (
              <div className="mb-6 rounded-xl bg-indigo-50 p-4 text-sm leading-6">
                <b>
                  {job.score}% {resume ? "resume" : "profile"} match
                </b>
                <p>
                  Matched terms · {job.matched.join(", ") || "None detected"}
                </p>
                {!!job.missing.length && (
                  <p>Skills to review · {job.missing.join(", ")}</p>
                )}
              </div>
            )}
            <h3 className="mb-3 border-t border-border pt-6 text-lg font-bold">
              Job description
            </h3>
            <p className="whitespace-pre-line text-[15px] leading-7 wrap-anywhere text-slate-700">
              {job.description}
            </p>
          </article>
        </div>
      )}
    </main>
  );
}

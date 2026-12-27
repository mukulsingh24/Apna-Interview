"use client";

import { useContext, Suspense, useEffect, useMemo, useState } from "react";
import {
  FiArrowUpRight,
  FiBriefcase,
  FiRefreshCw,
  FiFileText,
  FiMapPin,
  FiSearch,
  FiSliders,
  FiX,
  FiChevronLeft,
  FiChevronRight,
  FiCalendar,
} from "react-icons/fi";
import { api } from "@/components/dashboard/api";
import { useJobFeed } from "@/components/dashboard/useJobFeed";
import { ResumeContext } from "@/components/dashboard/ResumeContext";
import ResumeUpload from "@/components/dashboard/ResumeUpload";

import {
  ApplicationStatus,
  formatLocation,
  recordOpening,
  type Application,
} from "@/components/dashboard/ApplicationStatus";
import { useRouter, useSearchParams } from "next/navigation";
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
      {!compact && job.category && (
        <span className="job-tag">{job.category}</span>
      )}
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
  experience: "",
  keyword: "",
  role: "",
  location: "",
  mode: "",
  type: "",
  company: "",
};

const views = [
  ["", "All openings"],
  ["internships", "Internships"],
  ["freshers", "Early career"],
] as const;
type Query = typeof initial & {
  level: string;
  resumeText: string;
  page: number;
  remote: boolean;
  newest: boolean;
};
function search(query: Query, refresh: boolean, signal: AbortSignal) {
  return api<Feed>("job-match/search", { ...query, refresh }, signal);
}

export default function Jobs() {
  return (
    <Suspense fallback={<p role="status">Loading openings…</p>}>
      <JobSearch />
    </Suspense>
  );
}

function JobSearch() {
  const { resume, setResume, profile, setDescription } =
    useContext(ResumeContext);
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("view");
  const view =
    requested === "remote" || views.some(([id]) => id === requested)
      ? requested || ""
      : "";
  const remote = view === "remote";
  const internships = view === "internships";
  const level = internships
    ? "Internship"
    : view === "freshers"
      ? "Fresher"
      : "";
  const ranking = resume || profile.skills.join(" ");
  const [filters, setFilters] = useState(initial);
  const [advanced, setAdvanced] = useState(false);
  const [upload, showUpload] = useState(false);
  const [selected, select] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<boolean>();
  const newest = sort ?? !ranking;
  const query = useMemo(
    () => ({
      ...filters,
      role: filters.role
        .replace(/\beditors\b/gi, "editor")
        .replace(/\bjobs?\b/gi, "")
        .trim(),
      location: filters.location.trim(),
      resumeText: ranking,
      level: level || filters.experience,
      page,
      remote,
      newest,
    }),
    [filters, ranking, level, page, remote, newest],
  );
  const { feed, busy, error, refresh } = useJobFeed(query, search);
  const results = feed?.jobs ?? [];
  const job = selected ? results.find((j) => j.apply === selected) : results[0];
  const pages = feed ? Math.max(1, Math.ceil(feed.total / feed.pageSize)) : 1;
  const active = Object.values(filters).filter(Boolean).length;
  const advancedCount = [
    filters.experience,
    filters.category,
    filters.company,
    filters.type,
    filters.keyword,
    filters.mode === "Remote" ? "" : filters.mode,
  ].filter(Boolean).length;

  function goTo(next: number) {
    select("");
    setPage(next);
  }
  function update(next: typeof initial) {
    setFilters(next);
    goTo(1);
  }
  function change(key: keyof typeof filters, value: string) {
    update({ ...filters, [key]: value });
  }
  function switchView(next: string) {
    if (next === view) return;
    window.history.replaceState(
      null,
      "",
      next ? "/jobs?view=" + next : "/jobs",
    );
    const { role, location } = filters;
    update(
      remote || next === "remote"
        ? { ...initial, role, location }
        : { ...filters, type: "", experience: "" },
    );
    setAdvanced(false);
  }
  const linkedIn = new URLSearchParams({
    keywords: [filters.role, filters.keyword, filters.company]
      .filter(Boolean)
      .join(" "),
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
  if (internships) linkedIn.set("f_JT", "I");
  if (level === "Fresher") linkedIn.set("f_E", "1,2");

  // A refresh can remove the last page while someone is viewing it.
  if (feed && page > pages) goTo(pages);

  const [applications, setApplications] = useState<Record<string, Application>>(
    {},
  );
  const [trackingErrors, setTrackingErrors] = useState<Set<string>>(new Set());
  useEffect(() => {
    const controller = new AbortController();
    api<{ applications: Application[] }>(
      "job-match/applications",
      undefined,
      controller.signal,
    )
      .then(({ applications }) => {
        if (controller.signal.aborted) return;
        const history = Object.fromEntries(
          applications.map((item) => [item.apply, item]),
        );
        setApplications((current) => ({ ...history, ...current }));
      })
      .catch(() => {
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

  return (
    <main className="studio-content px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Jobs & internships
        </h1>
        <button
          className="inline-flex items-center gap-2 py-2 text-sm font-semibold text-primary-dark"
          aria-expanded={upload}
          onClick={() => showUpload(!upload)}
        >
          <FiFileText />{" "}
          {upload
            ? "Close upload"
            : resume
              ? "Change resume"
              : "Match my resume"}
        </button>
      </header>
      {upload && (
        <div className="panel mb-4 p-4">
          <ResumeUpload
            onAnalysisComplete={() => {
              showUpload(false);
              setSort(false);
              goTo(1);
            }}
          />
        </div>
      )}
      <section
        aria-label="Search openings"
        className="panel p-4 sm:px-6 sm:pb-5 sm:pt-3"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border">
          <div className="flex justify-between gap-3 text-sm font-semibold max-sm:w-full max-sm:text-[13px] sm:gap-7 sm:text-[15px]">
            {views.map(([id, label]) => (
              <button
                key={id}
                aria-pressed={view === id}
                onClick={() => switchView(id)}
                className="border-b-[3px] border-transparent pb-3 text-ink-soft hover:text-primary-dark aria-pressed:border-primary aria-pressed:text-primary-dark sm:pt-3"
              >
                {label}
              </button>
            ))}
          </div>
          <button
            className="pb-2 text-sm font-semibold text-ink-soft hover:text-primary-dark aria-pressed:text-primary-dark max-sm:hidden sm:py-3"
            aria-pressed={remote}
            onClick={() => switchView(remote ? "" : "remote")}
          >
            {remote ? "Back to all openings" : "Remote directory"}
          </button>
        </div>
        {remote && (
          <p className="mb-3 text-sm text-ink-soft">
            Search remote jobs by role and country on{" "}
            <a
              href="https://himalayas.app"
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Himalayas
            </a>
            .
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_auto]">
          <div className="relative">
            <FiSearch
              className="absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft"
              aria-hidden
            />
            <input
              type="search"
              aria-label="Role or company"
              placeholder={
                internships
                  ? "Search internships or companies"
                  : "Search by role or company"
              }
              className="h-12 w-full border border-border bg-canvas pr-3 pl-11 text-sm"
              maxLength={200}
              value={filters.role}
              onChange={(e) => change("role", e.target.value)}
            />
          </div>
          <div className="relative">
            <FiMapPin
              className="absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft"
              aria-hidden
            />
            <input
              type="search"
              aria-label={remote ? "Country" : "Location"}
              placeholder={remote ? "Country" : "City or country"}
              className="h-12 w-full border border-border bg-canvas pr-3 pl-11 text-sm"
              maxLength={200}
              value={filters.location}
              onChange={(e) => change("location", e.target.value)}
            />
          </div>
          {!remote && (
            <button
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-5 text-sm font-semibold aria-expanded:bg-primary-soft aria-expanded:text-primary-dark"
              aria-expanded={advanced}
              aria-controls="more-filters"
              onClick={() => setAdvanced(!advanced)}
            >
              <FiSliders /> More filters{" "}
              {advancedCount > 0 && "(" + advancedCount + ")"}
            </button>
          )}
        </div>
        {!remote && (
          <div id="more-filters" hidden={!advanced}>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label>
                Skill or keyword
                <input
                  placeholder="Python"
                  maxLength={200}
                  value={filters.keyword}
                  onChange={(e) => change("keyword", e.target.value)}
                />
              </label>
              {!level && (
                <label>
                  Experience
                  <select
                    value={filters.experience}
                    onChange={(e) => change("experience", e.target.value)}
                  >
                    <option value="">All</option>
                    <option>Senior</option>
                  </select>
                </label>
              )}
              {(["category", "mode", "type", "company"] as const).map((key) => {
                if (internships && key === "type") return null;
                const options =
                  key === "category"
                    ? ["Technical", "Non-technical"]
                    : key === "mode"
                      ? ["Remote", "Hybrid", "On-site"]
                      : (feed?.filters?.[key] ?? []);
                return (
                  <label key={key}>
                    {
                      {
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
                      {filters[key] && !options.includes(filters[key]) && (
                        <option>{filters[key]}</option>
                      )}
                      {options.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-ink-soft">
              Field and experience are estimated from each listing.
            </p>
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold">
          {!remote &&
            (
              [
                ["location", "India"],
                ["mode", "Remote"],
                ["role", profile.targetRole],
              ] as const
            ).map(
              ([k, v]) =>
                v && (
                  <button
                    key={k}
                    className="filter-chip inline-flex items-center gap-2"
                    aria-pressed={filters[k] === v}
                    onClick={() => change(k, filters[k] === v ? "" : v)}
                  >
                    {v} {filters[k] === v && <FiX aria-hidden />}
                  </button>
                ),
            )}
          <button
            className="py-2 text-xs text-primary-dark sm:hidden"
            onClick={() => switchView(remote ? "" : "remote")}
          >
            {remote ? "Back to all openings" : "Remote directory"}
          </button>
          {active > 0 && (
            <button
              className="px-2 py-2 text-primary-dark"
              onClick={() => update(initial)}
            >
              Clear filters
            </button>
          )}
          <a
            className="ml-auto inline-flex items-center gap-1 py-2 text-xs text-ink-soft hover:text-primary-dark sm:text-sm"
            href={"https://www.linkedin.com/jobs/search/?" + linkedIn}
            target="_blank"
            rel="noopener noreferrer"
          >
            Search LinkedIn <FiArrowUpRight />
          </a>
        </div>
      </section>
      {ranking && (
        <p className="mt-3 text-sm text-ink-soft">
          Matching against {resume ? "your resume" : "your profile skills"}.
          {resume && (
            <button
              className="ml-2 font-semibold text-primary-dark"
              onClick={() => {
                setResume("");
                setSort(undefined);
                goTo(1);
              }}
            >
              Clear resume
            </button>
          )}
        </p>
      )}
      <div className="my-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-soft">
        <div
          role="status"
          className="flex flex-wrap items-center gap-x-4 gap-y-1"
        >
          {feed ? (
            <>
              <strong className="text-base text-ink">
                {feed.total.toLocaleString()}{" "}
                {internships ? "internship" : "opening"}
                {feed.total !== 1 && "s"}
              </strong>
              <span className="inline-flex items-center gap-2 text-xs">
                <span
                  className={
                    error
                      ? "size-2 rounded-full bg-amber-500"
                      : "size-2 rounded-full bg-emerald-500"
                  }
                />
                Checked{" "}
                {new Date(feed.updated).toLocaleTimeString([], {
                  hour: "numeric",
                  minute: "2-digit",
                })}{" "}
                · Auto-refresh every minute
              </span>
            </>
          ) : (
            busy && "Checking job boards…"
          )}
        </div>
        <button
          className="inline-flex min-h-10 items-center gap-2 font-semibold text-primary-dark disabled:opacity-60"
          disabled={busy}
          onClick={refresh}
        >
          <FiRefreshCw className={busy ? "animate-spin" : ""} />{" "}
          {error ? "Retry" : "Refresh"}
        </button>
        {!remote && (
          <select
            aria-label="Sort openings"
            className="ml-auto max-w-48 border border-border bg-white px-3 py-2 font-semibold text-ink"
            value={String(newest)}
            onChange={(e) => {
              setSort(e.target.value === "true");
              goTo(1);
            }}
          >
            <option value="true">Newest first</option>
            <option value="false">
              {ranking ? "Best matches" : "Employer mix"}
            </option>
          </select>
        )}
        {feed && pages > 1 && (
          <div className="pagination flex items-center gap-3 font-semibold">
            <button
              className="disabled:opacity-40"
              disabled={busy || page === 1}
              onClick={() => goTo(page - 1)}
            >
              <FiChevronLeft /> Previous
            </button>
            <span>
              Page {page} of {pages}
            </span>
            <button
              className="disabled:opacity-40"
              disabled={busy || page >= pages}
              onClick={() => goTo(page + 1)}
            >
              Next <FiChevronRight />
            </button>
          </div>
        )}
      </div>
      {(error || feed?.partial) && (
        <p role="status" className="mb-4 text-sm text-amber-800">
          {error
            ? feed
              ? "Refresh failed. Showing the last results while we retry."
              : error
            : "Some job boards are temporarily unavailable."}
        </p>
      )}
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
      {feed && results.length === 0 && !busy && (
        <div className="panel px-5 py-12 text-center">
          <FiBriefcase className="mx-auto mb-3 text-2xl text-primary-dark" />
          <h2 className="text-lg font-bold">
            {internships ? "No matching internships" : "No matching openings"}
          </h2>
          <p className="mt-2 text-sm text-ink-soft">
            {active
              ? "Try a broader role or location."
              : "We’ll check again in a minute."}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {active > 0 && (
              <button className="action" onClick={() => update(initial)}>
                {internships ? "See all internships" : "Clear search"}
              </button>
            )}
            {view && (
              <button className="filter-chip" onClick={() => switchView("")}>
                Search all openings
              </button>
            )}
            {!view && (
              <button
                className="filter-chip"
                onClick={() => switchView("remote")}
              >
                Search remote jobs
              </button>
            )}
          </div>
        </div>
      )}
      {results.length > 0 && (
        <div className="grid items-start gap-5 md:grid-cols-[minmax(270px,2fr)_minmax(0,3fr)]">
          <div
            key={page}
            id="openings"
            className="job-list scrollbar-thin grid max-h-[60dvh] scroll-mt-24 gap-3 overflow-y-auto pr-2 md:sticky md:top-24 md:max-h-[calc(100dvh-8rem)]"
          >
            {results.map((j) => (
              <button
                key={j.apply}
                aria-pressed={j === job}
                aria-controls="details"
                className="listing"
                onClick={() => {
                  select(j.apply);
                  const target = document.getElementById("details");
                  if (
                    window.innerWidth < 768 ||
                    (target && target.getBoundingClientRect().top < 0)
                  )
                    window.requestAnimationFrame(() => {
                      const details = document.getElementById("details");
                      details?.focus({ preventScroll: true });
                      details?.scrollIntoView({ block: "start" });
                    });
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
                <span className="mt-3 flex items-center justify-between gap-2 text-xs text-ink-soft">
                  {new Date(j.date).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                  <span className="inline-flex items-center gap-1 font-semibold text-primary-dark">
                    View details <FiChevronRight />
                  </span>
                </span>
              </button>
            ))}
          </div>
          {!job ? (
            <div id="details" role="status" className="panel p-6">
              This opening is no longer on this page. Select another listing to
              view its details.
            </div>
          ) : (
            <article
              id="details"
              tabIndex={-1}
              className="panel min-w-0 scroll-mt-24 p-5 sm:p-8"
            >
              <button
                className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-dark md:hidden"
                onClick={() => {
                  const list = document.getElementById("openings");
                  list
                    ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
                    ?.focus({ preventScroll: true });
                  list?.scrollIntoView({ block: "start" });
                }}
              >
                <FiChevronLeft /> Back to results
              </button>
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
                className="action my-4 max-sm:w-full"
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
                className="filter-chip max-sm:mb-4 max-sm:w-full sm:ml-3"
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
                {internships ? "About the internship" : "Job description"}
              </h3>
              <p className="whitespace-pre-line text-[15px] leading-7 wrap-anywhere text-slate-700">
                {job.description}
              </p>
            </article>
          )}
        </div>
      )}
    </main>
  );
}

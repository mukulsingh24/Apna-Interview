"use client";

import { useContext, useEffect, useMemo, useState } from "react";
import {
  FiArrowUpRight,
  FiBriefcase,
  FiRefreshCw,
  FiFileText,
} from "react-icons/fi";
import { auth } from "@/app/firebase/firebase";
import { ResumeContext } from "@/components/dashboard/ResumeContext";
import ResumeUpload from "@/components/dashboard/ResumeUpload";

type Job = {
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
type Feed = { jobs: Job[]; updated: number; partial: boolean };
const initial = {
  keyword: "",
  role: "",
  location: "",
  mode: "",
  type: "",
  company: "",
};

export default function Jobs() {
  const { resume, setResume } = useContext(ResumeContext);
  const [filters, setFilters] = useState(initial);
  const [feed, setFeed] = useState<Feed>();
  const [error, setError] = useState("");
  const [version, refresh] = useState(0);
  const [upload, showUpload] = useState(false);
  const [selected, select] = useState("");
  const [limit, setLimit] = useState(20);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setError("");
      setFeed(undefined);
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
            body: JSON.stringify({ resumeText: resume }),
          },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.message || "Could not load jobs.");
        if (!controller.signal.aborted) setFeed(data);
      } catch (e) {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : "Unable to load jobs.");
      }
    }
    void load();
    return () => controller.abort();
  }, [resume, version]);

  const results = useMemo(() => {
    const normalized = (s: string) =>
      s.toLowerCase().replaceAll("bangalore", "bengaluru");
    const query = normalized(filters.role.trim()).split(/\s+/);
    return (feed?.jobs ?? [])
      .filter(
        (j) =>
          (!filters.mode || filters.mode === j.mode) &&
          (!filters.type || filters.type === j.type) &&
          (!filters.company || filters.company === j.company) &&
          (!filters.keyword.trim() ||
            normalized(j.description).includes(
              normalized(filters.keyword.trim()),
            )) &&
          normalized(j.location).includes(
            normalized(filters.location.trim()),
          ) &&
          query.every((word) =>
            normalized(j.title + " " + j.company).includes(word),
          ),
      )
      .sort(
        (a, b) =>
          (b.score ?? -1) - (a.score ?? -1) ||
          Date.parse(b.date) - Date.parse(a.date),
      );
  }, [feed, filters]);
  const job = results.find((j) => j.apply === selected) ?? results[0];
  function change(key: keyof typeof filters, value: string) {
    setFilters({ ...filters, [key]: value });
    select("");
    setLimit(20);
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
      <header className="banner">
        <p>
          <FiBriefcase /> Job Search
        </p>
        <h1>Find your next role</h1>
        <span>
          Explore employer listings and apply directly on their job boards.
        </span>
      </header>
      <div className="panel my-5 p-5">
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
          onSubmit={(e) => e.preventDefault()}
        >
          {(["role", "location", "keyword"] as const).map((key) => (
            <label key={key}>
              {
                {
                  role: "Role or company",
                  location: "Location",
                  keyword: "Skill or keyword",
                }[key]
              }
              <input
                placeholder={
                  {
                    role: "Software engineer",
                    location: "City or country",
                    keyword: "Python",
                  }[key]
                }
                value={filters[key]}
                onChange={(e) => change(key, e.target.value)}
              />
            </label>
          ))}
          {(["mode", "type", "company"] as const).map((key) => (
            <label key={key}>
              {
                { mode: "Workplace", type: "Job type", company: "Employer" }[
                  key
                ]
              }
              <select
                value={filters[key]}
                onChange={(e) => change(key, e.target.value)}
              >
                <option value="">All</option>
                {[...new Set(feed?.jobs.map((j) => j[key]).filter(Boolean))]
                  .sort()
                  .map((v) => (
                    <option key={v}>{v}</option>
                  ))}
              </select>
            </label>
          ))}
        </form>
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
            <button onClick={() => setResume("")}>Clear resume</button>
          )}
          <button
            onClick={() => {
              setFilters(initial);
              select("");
              setLimit(20);
            }}
          >
            Reset filters
          </button>
          <button
            className="ml-auto flex items-center gap-2"
            onClick={() => refresh(version + 1)}
          >
            <FiRefreshCw /> Refresh
          </button>
        </div>
        {upload && (
          <div className="mt-5">
            <ResumeUpload onAnalysisComplete={() => showUpload(false)} />
          </div>
        )}
        {resume && (
          <p className="mt-4 text-sm text-slate-600">
            Ranked by resume match. Recognized skills count for 70% and keywords
            for 30%. If only one is available it counts for 100%. This measures
            text overlap, not hiring odds.
          </p>
        )}
      </div>
      <div role="status" className="my-5 text-sm text-slate-600">
        {error ||
          (!feed
            ? "Checking employer boards?"
            : results.length +
              " openings ? " +
              (resume ? "Best matches" : "Newest first") +
              " ? Checked " +
              new Date(feed.updated).toLocaleTimeString() +
              " ? Cached for up to 5 minutes")}
        {feed?.partial && " ? Some boards are temporarily unavailable."}
      </div>
      {feed && !job && (
        <p>No openings match these filters. Try a broader title or location.</p>
      )}
      {job && (
        <div className="grid items-start gap-5 md:grid-cols-[minmax(270px,2fr)_3fr]">
          <div className="grid max-h-[55vh] gap-2 overflow-auto pr-2 md:sticky md:top-24 md:max-h-[78vh]">
            {results.slice(0, limit).map((j) => (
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
                  {j.score !== null && <span>{j.score}% match</span>}
                </span>
                <strong className="my-1 block">{j.title}</strong>
                <span className="text-sm text-slate-600">
                  {[j.location, j.mode].filter(Boolean).join(" ? ")}
                </span>
              </button>
            ))}
            {limit < results.length && (
              <button
                className="p-4 font-bold"
                onClick={() => setLimit(limit + 20)}
              >
                Show more jobs
              </button>
            )}
          </div>
          <article id="details" className="panel scroll-mt-24 p-6 sm:p-8">
            <p className="text-sm font-bold text-primary-dark">
              {job.company} ? {new Date(job.date).toLocaleDateString()}
            </p>
            <h2 className="my-3 text-2xl font-bold">{job.title}</h2>
            <p className="text-sm text-slate-600">
              {[job.location, job.type, job.mode].filter(Boolean).join(" ? ")}
            </p>
            <a
              className="action my-5"
              href={job.apply}
              target="_blank"
              rel="noopener noreferrer"
            >
              Apply at {job.company} <FiArrowUpRight />
            </a>
            {job.score !== null && (
              <div className="mb-6 rounded-xl bg-indigo-50 p-4 text-sm leading-6">
                <b>{job.score}% resume match</b>
                <p>
                  Matched terms ? {job.matched.join(", ") || "None detected"}
                </p>
                {!!job.missing.length && (
                  <p>Skills missing from resume ? {job.missing.join(", ")}</p>
                )}
              </div>
            )}
            <h3 className="mb-3 font-bold">Job description</h3>
            <p className="whitespace-pre-wrap text-sm leading-7 wrap-anywhere text-slate-700">
              {job.description}
            </p>
          </article>
        </div>
      )}
    </main>
  );
}

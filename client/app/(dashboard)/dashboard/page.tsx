"use client";
import Link from "next/link";
import {
  FiArrowUpRight,
  FiArrowRight,
  FiMessageSquare,
  FiFileText,
  FiBriefcase,
  FiBookOpen,
  FiGrid,
} from "react-icons/fi";
import { useEffect, useState } from "react";
import { useWorkspace } from "@/components/dashboard/ResumeContext";
import { api } from "@/components/dashboard/api";

type Row = {
  atsScore?: number;
  overallScore?: number;
  fileName?: string;
  targetRole?: string;
  createdAt: string;
};
const tools = [
  {
    name: "Resume & fit",
    copy: "Test resume edits and check a job description.",
    href: "/job-match",
    icon: FiFileText,
  },
  {
    name: "Find jobs",
    copy: "Explore graduate roles and experienced positions.",
    href: "/jobs",
    icon: FiBriefcase,
  },
  {
    name: "Internships",
    copy: "Find internships by role, company or location.",
    href: "/jobs?view=internships",
    icon: FiBookOpen,
  },
  {
    name: "Interview",
    copy: "Try a voice interview with adaptive follow-ups.",
    href: "/interview",
    icon: FiMessageSquare,
  },
];
export default function Dashboard() {
  const { profile } = useWorkspace();
  const [history, set] = useState<Row[][]>();
  const [error, fail] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all(
      ["resume", "job-match", "interview"].map((path) =>
        api<{ history: Row[] }>(
          path + "/history",
          undefined,
          controller.signal,
        ).then((r) => r.history),
      ),
    )
      .then(set)
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, []);
  return (
    <main className="studio-content px-5 py-9">
      <div className="welcome">
        <div>
          <p className="kicker">
            <FiGrid /> Home
          </p>
          <h1>Hi, {profile.fullName.split(" ")[0] || "there"}.</h1>
          <p>
            {profile.targetRole
              ? "Ready to practise for " + profile.targetRole + "?"
              : "Try a mock interview tailored to your next role."}
          </p>
          <Link href="/interview" className="action mt-6">
            Start interview <FiArrowRight />
          </Link>
        </div>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tools.map(({ name, href, icon: Icon, copy }) => (
          <Link href={href} className="panel p-6" key={name}>
            <div className="flex items-center justify-between">
              <span className="tool-icon">
                <Icon />
              </span>
              <FiArrowUpRight />
            </div>
            <h2 className="mt-5 text-xl font-bold">{name}</h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">{copy}</p>
          </Link>
        ))}
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[2fr_1fr]">
        <section className="panel p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Recent scores</h2>
            <Link
              className="text-sm font-bold text-primary-dark"
              href="/history"
            >
              All activity →
            </Link>
          </div>
          {error
            ? "Couldn’t load scores."
            : !history
              ? "Loading…"
              : history.map((rows, i) => (
                  <div
                    className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4"
                    key={i}
                  >
                    <div>
                      <b>{["Resume", "Job fit", "Interview"][i]}</b>
                      <p className="mt-1 text-xs text-ink-soft">
                        {rows[0]
                          ? new Date(rows[0].createdAt).toLocaleDateString(
                              "en-IN",
                            )
                          : "No reviews yet"}
                      </p>
                    </div>
                    <div
                      className="ml-auto flex items-end gap-1"
                      aria-label="Last five scores"
                    >
                      {rows
                        .slice(0, 5)
                        .reverse()
                        .map((r) => (
                          <span
                            key={r.createdAt}
                            title={String(r.atsScore ?? r.overallScore)}
                            style={{
                              height:
                                3 + (r.atsScore ?? r.overallScore ?? 0) * 0.35,
                            }}
                            className="w-3 rounded-sm bg-primary opacity-50 last:opacity-100"
                          />
                        ))}
                    </div>
                    <strong>
                      {rows[0]
                        ? String(rows[0].atsScore ?? rows[0].overallScore) +
                          "/100"
                        : "—"}
                    </strong>
                  </div>
                ))}
        </section>
        <aside className="panel p-6">
          <h2 className="text-xl font-bold">Your focus</h2>
          <p className="mt-4 font-semibold">
            {profile.targetRole || "Choose a target role"}
          </p>
          <p className="mt-2 text-sm text-ink-soft">
            {[profile.experienceLevel, profile.education]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="my-5 flex flex-wrap gap-2">
            {profile.skills.length
              ? profile.skills.map((s) => (
                  <span key={s} className="job-tag">
                    {s}
                  </span>
                ))
              : "Add skills to personalise job rankings."}
          </div>
          <Link className="text-sm font-bold text-primary-dark" href="/profile">
            Edit profile →
          </Link>
        </aside>
      </div>
    </main>
  );
}

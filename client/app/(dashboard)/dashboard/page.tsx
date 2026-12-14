"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  FiArrowRight,
  FiBarChart2,
  FiClock,
  FiGrid,
  FiFileText,
  FiMessageCircle,
  FiTarget,
} from "react-icons/fi";
import { auth } from "@/app/firebase/firebase";
import { Analysis } from "@/types/analysis";
import { JobMatchAnalysis } from "@/types/jobMatchAnalysis";
import { InterviewSession } from "@/types/interviewSession";

type Activity = {
  id: string;
  type: "resume" | "job" | "interview";
  title: string;
  description: string;
  score: number;
  createdAt?: string | null;
};

function ScoreCard({
  label,
  score,
  description,
  href,
  icon: Icon,
  tone,
}: {
  label: string;
  score: number | null;
  description: string;
  href: string;
  icon: typeof FiFileText;
  tone: "mint" | "coral" | "blue";
}) {
  const style = {
    mint: "bg-[#e1f8ef] text-[#08785f] ring-[#bbe8d7]",
    coral: "bg-[#ffe9e2] text-[#b45746] ring-[#f7c8bb]",
    blue: "bg-[#e9efff] text-[#5772c0] ring-[#d4ddf7]",
  }[tone];
  return (
    <article className="group flex flex-col rounded-[1.25rem] border border-[#dfdeef] bg-white p-5 shadow-[0_18px_42px_-34px_rgba(16,42,67,0.4)] transition hover:-translate-y-1 hover:border-[#b7d5cc] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.13em] text-ink-soft">
            {label}
          </p>
          <p className="font-display mt-3 text-4xl font-bold tracking-tight text-[#191932]">
            {score ?? "—"}
            {score !== null && (
              <span className="ml-1 text-lg text-ink-soft">/100</span>
            )}
          </p>
        </div>
        <span
          className={`flex h-11 w-11 items-center justify-center rounded-2xl ring-1 ${style}`}
        >
          <Icon size={20} />
        </span>
      </div>
      <p className="mt-5 text-sm leading-6 text-ink-soft">{description}</p>
      <Link
        href={href}
        className="mt-auto pt-5 inline-flex items-center gap-2 text-sm font-bold text-[#5444bd] transition group-hover:gap-3"
      >
        Open workspace <FiArrowRight size={16} />
      </Link>
    </article>
  );
}

export default function Dashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [resumes, setResumes] = useState<Analysis[]>([]);
  const [matches, setMatches] = useState<JobMatchAnalysis[]>([]);
  const [interviews, setInterviews] = useState<InterviewSession[]>([]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setLoading(false);
        return;
      }
      try {
        const token = await currentUser.getIdToken();
        const headers = { Authorization: `Bearer ${token}` };
        const [resumeResponse, matchResponse, interviewResponse] =
          await Promise.all([
            fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/resume/history`, {
              headers,
            }),
            fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/job-match/history`, {
              headers,
            }),
            fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/interview/history`, {
              headers,
            }),
          ]);
        const [resumeData, matchData, interviewData] = await Promise.all([
          resumeResponse.json(),
          matchResponse.json(),
          interviewResponse.json(),
        ]);
        if (resumeResponse.ok) setResumes(resumeData.history ?? []);
        if (matchResponse.ok) setMatches(matchData.history ?? []);
        if (interviewResponse.ok) setInterviews(interviewData.history ?? []);
      } catch (error) {
        console.error("Failed to fetch dashboard history:", error);
      } finally {
        setLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const latestResume = resumes[0] ?? null;
  const latestMatch = matches[0] ?? null;
  const latestInterview = interviews[0] ?? null;
  const name = user?.displayName || user?.email?.split("@")[0] || "there";
  const readiness = [
    latestResume?.atsScore,
    latestMatch?.atsScore,
    latestInterview?.overallScore,
  ].filter((score): score is number => typeof score === "number");
  const averageReadiness = readiness.length
    ? Math.round(
        readiness.reduce((total, score) => total + score, 0) / readiness.length,
      )
    : null;
  const recent: Activity[] = [
    ...resumes.map((item) => ({
      id: `resume-${item.id}`,
      type: "resume" as const,
      title: "Resume analyzed",
      description: item.fileName || "Resume document",
      score: item.atsScore,
      createdAt: item.createdAt,
    })),
    ...matches.map((item) => ({
      id: `match-${item.id}`,
      type: "job" as const,
      title: "Role matched",
      description: "Job description comparison",
      score: item.atsScore,
      createdAt: item.createdAt,
    })),
    ...interviews
      .filter((item) => item.overallScore !== null)
      .map((item) => ({
        id: `interview-${item.id}`,
        type: "interview" as const,
        title: "Practice completed",
        description: `${item.targetRole} · ${item.difficulty}`,
        score: item.overallScore as number,
        createdAt: item.completedAt || item.createdAt,
      })),
  ]
    .sort(
      (a, b) =>
        new Date(b.createdAt || 0).getTime() -
        new Date(a.createdAt || 0).getTime(),
    )
    .slice(0, 4);

  if (loading)
    return (
      <main className="flex min-h-[calc(100vh-73px)] items-center justify-center bg-transparent">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#62647c]">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#bde9dc] border-t-[#6754de]" />{" "}
          Loading dashboard…
        </div>
      </main>
    );

  return (
    <main className="min-h-screen bg-transparent px-4 py-7 text-[#191932] sm:px-6 sm:py-10 lg:px-8">
      <div className="studio-content">
        <section className="hero-band relative overflow-hidden rounded-[1.5rem] bg-[#191932] px-6 py-8 text-white sm:px-9 sm:py-10">
          <div className="pointer-events-none absolute -right-18 -top-16 h-64 w-64 rounded-full bg-[#c8ff77]/25 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 left-1/3 h-42 w-72 rounded-full bg-[#ff8b7b]/15 blur-3xl" />
          <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#cdff86] inline-flex items-center gap-2">
                <FiGrid /> Dashboard
              </p>
              <h1 className="font-display mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
                Good to see you, {name}.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">
                Check your resume, explore openings or rehearse an upcoming
                interview.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/8 px-5 py-4 backdrop-blur-sm">
              <p className="text-xs font-bold uppercase tracking-[0.13em] text-white/80">
                Average score
              </p>
              <p className="font-display mt-1 text-3xl font-bold">
                {averageReadiness ?? "—"}
                {averageReadiness !== null && (
                  <span className="text-base text-white/80">/100</span>
                )}
              </p>
              <p className="mt-1 text-xs text-white/60">
                Average of your latest checks
              </p>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-4 md:grid-cols-3">
          <ScoreCard
            label="Resume score"
            score={latestResume?.atsScore ?? null}
            description="Your latest ATS score."
            href="/resume-analysis"
            icon={FiFileText}
            tone="mint"
          />
          <ScoreCard
            label="Job match"
            score={latestMatch?.atsScore ?? null}
            description="How your resume maps to the last job description."
            href="/job-match"
            icon={FiTarget}
            tone="coral"
          />
          <ScoreCard
            label="Interview score"
            score={latestInterview?.overallScore ?? null}
            description="Your most recent interview performance."
            href="/interview"
            icon={FiMessageCircle}
            tone="blue"
          />
        </section>

        <section className="mt-9 grid gap-5 lg:grid-cols-[1.2fr_.8fr]">
          <div>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#5340b6]">
                  Quick actions
                </p>
                <h2 className="font-display mt-1 text-2xl font-bold tracking-tight">
                  Preparation tools
                </h2>
              </div>
              <Link
                href="/history"
                className="hidden text-sm font-bold text-[#5444bd] sm:inline"
              >
                Full history <FiArrowRight className="inline" />
              </Link>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {[
                {
                  href: "/resume-analysis",
                  icon: FiFileText,
                  title: "Resume Check",
                  copy: "Find what an ATS can read.",
                },
                {
                  href: "/job-match",
                  icon: FiTarget,
                  title: "Job Match",
                  copy: "Compare a job description.",
                },
                {
                  href: "/interview",
                  icon: FiMessageCircle,
                  title: "Interview Prep",
                  copy: "Practice with live follow-ups.",
                },
              ].map(({ href, icon: Icon, title, copy }, index) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex flex-col rounded-[1.25rem] border border-[#dfdeef] bg-white p-5 transition hover:-translate-y-1 hover:border-[#98cfbf] hover:shadow-lg"
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${index === 0 ? "bg-[#eceaff] text-[#5847bc]" : index === 1 ? "bg-[#ffe9e1] text-[#b85a47]" : "bg-[#e9efff] text-[#5974bf]"}`}
                  >
                    <Icon size={19} />
                  </span>
                  <h3 className="font-display mt-5 font-bold">{title}</h3>
                  <p className="mt-2 grow text-sm leading-6 text-ink-soft">
                    {copy}
                  </p>
                  <FiArrowRight
                    className="mt-4 text-[#5444bd] transition group-hover:translate-x-1"
                    size={17}
                  />
                </Link>
              ))}
            </div>
          </div>
          <aside className="banner flex flex-col justify-center">
            <p>Job Search</p>
            <h2 className="my-4 text-3xl font-bold">Explore open roles</h2>
            <span>Browse current openings and rank them by resume match.</span>
            <Link className="action mt-6 self-start" href="/jobs">
              Find jobs <FiArrowRight />
            </Link>
          </aside>
        </section>

        <section className="mt-9 panel p-5 sm:p-7">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#5340b6]">
                Recent activity
              </p>
              <h2 className="font-display mt-1 text-xl font-bold">
                Latest results
              </h2>
            </div>
            <Link
              href="/history"
              className="rounded-xl border border-[#dfdeef] px-3 py-2 text-sm font-bold text-[#506a64] transition hover:bg-[#f1f9f6]"
            >
              View history
            </Link>
          </div>
          {recent.length ? (
            <div className="mt-6 divide-y divide-[#e8efec]">
              {recent.map((activity) => {
                const Icon =
                  activity.type === "resume"
                    ? FiFileText
                    : activity.type === "job"
                      ? FiTarget
                      : FiMessageCircle;
                const tint =
                  activity.type === "resume"
                    ? "bg-[#eceaff] text-[#5847bc]"
                    : activity.type === "job"
                      ? "bg-[#ffe9e1] text-[#b85a47]"
                      : "bg-[#e9efff] text-[#5974bf]";
                return (
                  <div
                    key={activity.id}
                    className="flex flex-col gap-4 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tint}`}
                      >
                        <Icon size={18} />
                      </span>
                      <div>
                        <p className="font-semibold text-[#23404a]">
                          {activity.title}
                        </p>
                        <p className="mt-1 text-sm text-ink-soft">
                          {activity.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 sm:text-right">
                      <span className="rounded-full bg-[#f1f7f5] px-3 py-1.5 font-mono-num text-sm font-bold text-[#315d53]">
                        {activity.score}/100
                      </span>
                      {activity.createdAt && (
                        <span className="inline-flex items-center gap-1 text-xs text-ink-soft">
                          <FiClock size={12} />
                          {new Date(activity.createdAt).toLocaleDateString(
                            "en-IN",
                            { day: "numeric", month: "short" },
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-7 rounded-2xl border border-dashed border-[#c9dcd5] bg-[#f9fbfa] px-6 py-10 text-center">
              <FiBarChart2 className="mx-auto text-[#85a89e]" size={26} />
              <p className="mt-3 font-display font-bold text-[#28454b]">
                No results yet
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-soft">
                Your resume checks and interview scores will appear here.
              </p>
              <Link
                href="/resume-analysis"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#191932] px-4 py-2.5 text-sm font-bold text-white"
              >
                Check my resume <FiArrowRight size={16} />
              </Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

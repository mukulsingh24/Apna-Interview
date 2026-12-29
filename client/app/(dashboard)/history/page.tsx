"use client";

import { useEffect, useState } from "react";
import { auth } from "@/app/firebase/firebase";
import { onAuthStateChanged } from "firebase/auth";
import {
  ApplicationStatus,
  formatLocation,
  type Application,
} from "@/components/dashboard/ApplicationStatus";
import {
  FiActivity,
  FiFileText,
  FiTarget,
  FiBriefcase,
  FiMessageSquare,
  FiClock,
  FiArrowUpRight,
} from "react-icons/fi";
import Review, {
  type InterviewResult,
  type ResponsePair,
} from "@/components/interview/Review";
import type { Analysis } from "@/types/analysis";
import type { JobMatchAnalysis } from "@/types/jobMatchAnalysis";
import Report from "@/components/dashboard/Report";
import Link from "next/link";

type InterviewActivity = {
  feedback: InterviewResult;
  answers: ResponsePair[];
  totalQuestions: number;
  id: string;
  targetRole?: string;
  overallScore?: number | null;
  createdAt: string;
};

type Activity = {
  id: string;
  type: "resume" | "job" | "interview" | "application";
  review?: InterviewActivity;
  report?: Analysis | JobMatchAnalysis;
  application?: Application;
  title: string;
  subtitle: string;
  score?: number;
  createdAt: string;
};

const emptyActions = {
  all: ["/job-match", "Check your resume"],
  resume: ["/job-match", "Check your resume"],
  job: ["/job-match", "Compare a job"],
  application: ["/jobs", "Find jobs"],
  interview: ["/interview", "Start an interview"],
} as const;
const icons = {
  resume: FiFileText,
  job: FiTarget,
  application: FiBriefcase,
  interview: FiMessageSquare,
};

function applicationActivity(item: Application): Activity {
  return {
    id: "application-" + item.id,
    type: "application",
    title: item.title + " at " + item.company,
    subtitle: formatLocation(item.location) + " · " + item.source,
    createdAt: item.appliedAt ?? item.openedAt,
    application: item,
  };
}

function recentFirst(a: Activity, b: Activity) {
  return Date.parse(b.createdAt) - Date.parse(a.createdAt);
}

export default function HistoryPage() {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [filter, setFilter] = useState<keyof typeof emptyActions>("all");
  const visible = activities.filter(
    (a) => filter === "all" || a.type === filter,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setLoading(false);
        return;
      }

      try {
        const token = await user.getIdToken();

        const [
          resumeResponse,
          jobMatchResponse,
          interviewResponse,
          applicationResponse,
        ] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/resume/history`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/job-match/history`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/interview/history`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
          fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/api/job-match/applications`,
            {
              headers: { Authorization: `Bearer ${token}` },
            },
          ).catch(() => null),
        ]);

        const applications: Application[] = applicationResponse?.ok
          ? (await applicationResponse.json()).applications
          : [];
        if (!applicationResponse?.ok)
          setError("Couldn’t load your external applications.");

        const resumeData = await resumeResponse.json();
        const jobMatchData = await jobMatchResponse.json();
        const interviewData = await interviewResponse.json();

        const resumeActivities: Activity[] = (resumeData.history || []).map(
          (item: Analysis) => ({
            report: item,
            id: `resume-${item.id}`,
            type: "resume",
            title: "Resume reviewed",
            subtitle: item.fileName || "Resume",
            score: item.atsScore,
            createdAt: item.createdAt,
          }),
        );

        const jobActivities: Activity[] = (jobMatchData.history || []).map(
          (item: JobMatchAnalysis) => ({
            report: item,
            id: `job-${item.id}`,
            type: "job",
            title: "Job fit reviewed",
            subtitle: "Job description comparison",
            score: item.atsScore,
            createdAt: item.createdAt,
          }),
        );

        const interviewActivities: Activity[] = (
          interviewData.history || []
        ).map((item: InterviewActivity) => ({
          review: item,
          id: `interview-${item.id}`,
          type: "interview",
          title: "Interview",
          subtitle: item.targetRole
            ? `${item.targetRole} · ${item.answers?.length ?? 0} of ${item.totalQuestions} answered`
            : "Interview preparation session",
          score: item.overallScore ?? undefined,
          createdAt: item.createdAt,
        }));

        const combinedActivities = [
          ...resumeActivities,
          ...jobActivities,
          ...interviewActivities,
          ...applications.map(applicationActivity),
        ].sort(recentFirst);

        setActivities(combinedActivities);
      } catch (error) {
        console.error("Failed to fetch activity history:", error);
        setError("Failed to load activity history.");
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <main className="flex min-h-[80vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
          <p className="text-sm text-slate-500">Loading activity history...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
      <div className="studio-content">
        <header className="banner mb-6">
          <p>
            <FiClock /> Activity
          </p>
          <h1>Your activity</h1>
          <span>
            Review your resume scores, matches, applications and interviews.
          </span>
        </header>
        <div className="mb-5 flex flex-wrap gap-2">
          {(["all", "resume", "job", "application", "interview"] as const).map(
            (key, i) => (
              <button
                key={key}
                className="filter-chip"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
              >
                {
                  [
                    "All activity",
                    "Resumes",
                    "Job fit",
                    "Applications",
                    "Interview",
                  ][i]
                }
              </button>
            ),
          )}
        </div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <div className="panel overflow-hidden">
          {visible.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {visible.map((activity) => {
                const Icon = icons[activity.type];
                return (
                  <div key={activity.id}>
                    <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                      <div className="flex min-w-0 items-center gap-4">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg ${
                            activity.type === "resume"
                              ? "bg-indigo-50"
                              : activity.type === "job"
                                ? "bg-emerald-50"
                                : "bg-violet-50"
                          }`}
                        >
                          <Icon className="text-primary-dark" aria-hidden />
                        </div>

                        <div>
                          <p className="font-medium text-slate-900">
                            {activity.application ? (
                              <a
                                href={activity.application.apply}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline underline-offset-2"
                              >
                                {activity.title}{" "}
                                <FiArrowUpRight className="inline" />
                              </a>
                            ) : (
                              activity.title
                            )}
                          </p>

                          <p className="mt-1 text-sm text-slate-500">
                            {activity.subtitle}
                          </p>
                          {activity.application && (
                            <ApplicationStatus
                              item={activity.application}
                              onChange={(updated) =>
                                setActivities((prev) =>
                                  prev
                                    .map((a) =>
                                      a.id === activity.id
                                        ? applicationActivity(updated)
                                        : a,
                                    )
                                    .sort(recentFirst),
                                )
                              }
                            />
                          )}
                        </div>
                      </div>

                      <div className="ml-15 flex shrink-0 items-center gap-4 sm:ml-0 sm:flex-col sm:items-end sm:gap-1">
                        {activity.score !== undefined && (
                          <span
                            className={`inline-flex rounded-full px-3 py-1 text-sm font-medium ${
                              activity.type === "resume"
                                ? "bg-indigo-50 text-indigo-700"
                                : activity.type === "job"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-violet-50 text-violet-700"
                            }`}
                          >
                            Score {activity.score}/100
                          </span>
                        )}

                        <p className="text-xs text-ink-soft">
                          {new Date(activity.createdAt).toLocaleString(
                            "en-IN",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              ...(activity.application
                                ? ({
                                    hour: "numeric",
                                    minute: "2-digit",
                                  } as const)
                                : {}),
                            },
                          )}
                        </p>
                      </div>
                    </div>
                    {(activity.report || activity.review?.feedback) && (
                      <details className="px-5 pb-5">
                        <summary className="mb-3 rounded-xl bg-primary-soft px-4 py-3 text-sm font-bold text-primary-dark">
                          View feedback
                        </summary>
                        {activity.report && <Report data={activity.report} />}
                        {activity.review?.feedback && (
                          <Review
                            result={activity.review.feedback}
                            answers={activity.review.answers || []}
                            sessionId={activity.review.id}
                            onUpdate={(feedback) =>
                              setActivities((current) =>
                                current.map((entry) =>
                                  entry.id === activity.id && entry.review
                                    ? {
                                        ...entry,
                                        score: feedback.overallScore,
                                        review: {
                                          ...entry.review,
                                          feedback,
                                          overallScore: feedback.overallScore,
                                        },
                                      }
                                    : entry,
                                ),
                              )
                            }
                          />
                        )}
                      </details>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex min-h-80 flex-col items-center justify-center px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-xl">
                <FiActivity className="text-primary-dark" />
              </div>

              <p className="mt-4 font-medium text-slate-800">No activity yet</p>

              <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                Your resume analyses, job matches, external applications and
                interviews will appear here.
              </p>

              <Link href={emptyActions[filter][0]} className="action mt-5">
                {emptyActions[filter][1]}
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

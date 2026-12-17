"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FiMessageSquare,
  FiPlay,
  FiCompass,
  FiCpu,
  FiMessageCircle,
  FiRotateCcw,
} from "react-icons/fi";
import { useWorkspace } from "@/components/dashboard/ResumeContext";
import Review, { type InterviewResult } from "@/components/interview/Review";
import InterviewRoom from "@/components/interview/InterviewRoom";
import { auth } from "@/app/firebase/firebase";

type InterviewQuestion = {
  id: number;
  question: string;
  acknowledgment?: string;
};
type InterviewSession = {
  id: number;
  targetRole: string;
  difficulty: string;
  interviewType: string;
  totalQuestions: number;
  questions: InterviewQuestion[];
  status: string;
};
const roles = [
  "Frontend Developer",
  "Backend Developer",
  "Full-stack Developer",
  "Data Analyst",
  "Product Designer",
  "Software Engineer",
];
const modes = [
  {
    value: "Technical",
    label: "Technical",
    copy: "Systems, debugging, decisions",
    icon: FiCpu,
  },
  {
    value: "Behavioral",
    label: "Behavioral",
    copy: "Stories, ownership, communication",
    icon: FiMessageCircle,
  },
  {
    value: "Mixed",
    label: "Mixed",
    copy: "A realistic blend",
    icon: FiCompass,
  },
] as const;

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export default function InterviewPage() {
  const { profile } = useWorkspace();
  const [targetRole, setTargetRole] = useState(profile.targetRole);
  const [difficulty, setDifficulty] = useState(
    ["Student", "Fresher"].includes(profile.experienceLevel)
      ? "Easy"
      : "Medium",
  );
  const [interviewType, setInterviewType] = useState<
    "Technical" | "Behavioral" | "Mixed"
  >("Mixed");

  const [session, setSession] = useState<InterviewSession | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [activeQuestion, setActiveQuestion] = useState(0);
  const [result, setResult] = useState<InterviewResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ended, setEnded] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!session || result || ended) return;
    const clock = window.setInterval(
      () => setElapsed((seconds) => seconds + 1),
      1000,
    );
    return () => window.clearInterval(clock);
  }, [session, result, ended]);

  const answeredCount = useMemo(
    () => Object.values(answers).filter((answer) => answer.trim()).length,
    [answers],
  );
  const currentQuestion = session?.questions[activeQuestion];

  const startInterview = async () => {
    if (!targetRole.trim()) {
      setError("Add the role you want to practice for first.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const user = auth.currentUser;
      if (!user)
        throw new Error("Please sign in again before starting practice.");
      const token = await user.getIdToken();
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/interview/start`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            targetRole: targetRole.trim(),
            difficulty,
            interviewType,
          }),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error || data.message || "Could not create an interview.",
        );
      setSession(data.session);
      setAnswers({});
      setActiveQuestion(0);
      setElapsed(0);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not create an interview.",
      );
    } finally {
      setLoading(false);
    }
  };

  const nextQuestion = async (needsSupport: boolean) => {
    if (!session || !currentQuestion || loading) return;
    setLoading(true);
    setError("");
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/interview/${session.id}/next`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify({
            questionId: currentQuestion.id,
            needsSupport,
            answer: answers[currentQuestion.id],
          }),
          signal: AbortSignal.timeout(20000),
        },
      );
      const data = await response.json();
      if (!response.ok || !data.questions?.[activeQuestion + 1])
        throw new Error(data.message || "Could not load a follow-up.");
      setSession({ ...session, questions: data.questions });
      setActiveQuestion(activeQuestion + 1);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not load a follow-up.",
      );
    } finally {
      setLoading(false);
    }
  };

  const completeInterview = async () => {
    if (!session) return;
    if (answeredCount !== session.totalQuestions) {
      setError("Answer every question before asking for feedback.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const user = auth.currentUser;
      if (!user)
        throw new Error("Please sign in again before scoring your practice.");
      const token = await user.getIdToken();
      const payload = session.questions.map((question) => ({
        questionId: question.id,
        question: question.question,
        answer: answers[question.id]?.trim() || "",
      }));
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/interview/${session.id}/complete`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ answers: payload }),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error || data.message || "Could not score this practice.",
        );
      setResult(data.evaluation);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not score this practice.",
      );
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setEnded(false);
    setSession(null);
    setResult(null);
    setAnswers({});
    setActiveQuestion(0);
    setError("");
    setElapsed(0);
  };

  if (result && session)
    return (
      <main className="studio-content px-5 py-9">
        <header className="banner mb-6">
          <p>Practice review · {formatTime(elapsed)}</p>
          <h1>{session.targetRole}</h1>
          <button className="action mt-3" onClick={reset}>
            <FiRotateCcw />
            Practice again
          </button>
        </header>
        <Review
          result={result}
          answers={session.questions.map((q) => ({
            questionId: q.id,
            question: q.question,
            answer: answers[q.id],
          }))}
        />
      </main>
    );
  if (session && currentQuestion) {
    const complete = answeredCount === session.totalQuestions;
    if (ended) {
      return (
        <main className="mx-auto my-12 max-w-xl rounded-3xl border border-border bg-white p-7 text-ink">
          <h1 className="font-display text-2xl font-bold">Interview ended</h1>
          <p className="mt-3 text-sm leading-6 text-ink-soft">
            Camera and microphone are off.
            {!complete &&
              " Resume to finish and get feedback. Your draft stays here until you leave this page."}
          </p>
          {error && (
            <p role="alert" className="mt-4 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-3 text-sm font-bold">
            {complete && (
              <button
                className="rounded-xl bg-ink px-4 py-3 text-white"
                disabled={loading}
                onClick={completeInterview}
              >
                {loading ? "Scoring your interview…" : "Retry scoring"}
              </button>
            )}
            {!loading && (
              <>
                <button
                  className="rounded-xl bg-primary-dark px-4 py-3 text-white"
                  onClick={() => {
                    setError("");
                    setEnded(false);
                  }}
                >
                  Resume interview
                </button>
                <button
                  className="rounded-xl border border-border px-4 py-3"
                  onClick={reset}
                >
                  Discard & start over
                </button>
              </>
            )}
          </div>
        </main>
      );
    }
    return (
      <InterviewRoom
        session={session}
        index={activeQuestion}
        time={formatTime(elapsed)}
        answer={answers[currentQuestion.id] ?? ""}
        save={(value) => {
          setAnswers((previous) => {
            if (value === previous[currentQuestion.id]) return previous;
            const updated = { ...previous, [currentQuestion.id]: value };
            for (const later of session.questions.slice(activeQuestion + 1))
              delete updated[later.id];
            return updated;
          });
        }}
        busy={loading}
        error={error}
        next={nextQuestion}
        end={() => {
          setEnded(true);
          if (complete) void completeInterview();
        }}
      />
    );
  }

  return (
    <main className="studio-content px-5 py-9">
      <header className="banner">
        <p>
          <FiMessageSquare />
          Practice
        </p>
        <h1>Meet your interviewer</h1>
        <span>
          Speak naturally. Your interviewer uses each answer to choose a
          follow-up and adjust the difficulty.
        </span>
      </header>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
        <section className="panel p-6 sm:p-8">
          <h2 className="mb-5 text-xl font-bold">
            What would you like to practise?
          </h2>
          <label>
            Role or topic
            <input
              maxLength={120}
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="Video editing, React, data structures…"
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            {[
              ...new Set(
                [profile.targetRole, ...profile.skills, ...roles].filter(
                  Boolean,
                ),
              ),
            ]
              .slice(0, 6)
              .map((role) => (
                <button
                  key={role}
                  className="filter-chip"
                  aria-pressed={targetRole === role}
                  onClick={() => setTargetRole(role)}
                >
                  {role}
                </button>
              ))}
          </div>
          <h3 className="mt-7 mb-3 font-bold">Interview style</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {modes.map(({ value, label, icon: Icon, copy }) => (
              <button
                className="mode"
                key={value}
                aria-pressed={interviewType === value}
                onClick={() => setInterviewType(value)}
              >
                <Icon />
                <b>{label}</b>
                <span>{copy}</span>
              </button>
            ))}
          </div>
          <h3 className="mt-7 mb-3 font-bold">Starting difficulty</h3>
          <div className="flex flex-wrap gap-2">
            {["Easy", "Medium", "Hard"].map((d) => (
              <button
                key={d}
                className="filter-chip"
                aria-pressed={difficulty === d}
                onClick={() => setDifficulty(d)}
              >
                {d}
              </button>
            ))}
          </div>
          {error && (
            <p role="alert" className="mt-4 text-red-700">
              {error}
            </p>
          )}
          <button
            className="action mt-7"
            disabled={loading}
            onClick={startInterview}
          >
            <FiPlay />
            {loading ? "Preparing your interview…" : "Start interview"}
          </button>
        </section>
        <aside className="session-info">
          <h2 className="text-2xl font-bold">
            Take your time
            {profile.fullName ? ", " + profile.fullName.split(" ")[0] : ""}.
          </h2>
          <p>
            Allow voice input and wait for “Listening”. Pause or mute after
            speaking to send your answer. You can also say “pass” or type
            instead.
          </p>
          <p>
            Camera is optional. Answer text is saved for your review and may be
            sent to the AI interviewer.
          </p>
        </aside>
      </div>
    </main>
  );
}

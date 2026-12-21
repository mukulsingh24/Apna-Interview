"use client";

import { useCallback, useEffect, useState } from "react";
import { FiRotateCcw } from "react-icons/fi";
import { api } from "@/components/dashboard/api";
import Review, { type InterviewResult } from "@/components/interview/Review";
import InterviewRoom from "@/components/interview/InterviewRoom";
import Setup, { type Settings } from "@/components/interview/Setup";
import Recordings from "@/components/interview/Recordings";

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

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export default function InterviewPage() {
  const [settings, configure] = useState<Settings>();
  const [clips, setClips] = useState<{ sessionId: number; blob: Blob }[]>([]);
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

  const answeredCount = Object.values(answers).filter((answer) =>
    answer.trim(),
  ).length;
  const currentQuestion = session?.questions[activeQuestion];
  const sessionId = session?.id;
  const onClip = useCallback(
    (blob: Blob) => {
      if (sessionId) setClips((previous) => [...previous, { sessionId, blob }]);
    },
    [sessionId],
  );

  async function request(action: () => Promise<void>) {
    if (loading) return;
    setError("");
    setLoading(true);
    try {
      await action();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Couldn’t reach the interviewer. Please retry.",
      );
    } finally {
      setLoading(false);
    }
  }

  function startInterview(options: Settings) {
    const { targetRole, difficulty, interviewType, length, context } = options;
    if (!targetRole.trim()) return setError("Enter a role or skill to start.");
    void request(async () => {
      const data = await api<{ session: InterviewSession }>(
        "interview/start",
        {
          targetRole: targetRole.trim(),
          difficulty,
          interviewType,
          length,
          context,
        },
        AbortSignal.timeout(30000),
      );
      configure(options);
      setClips([]);
      setSession(data.session);
    });
  }

  function nextQuestion(needsSupport: boolean) {
    if (!session || !currentQuestion) return;
    void request(async () => {
      const data = await api<{ questions: InterviewQuestion[] }>(
        `interview/${session.id}/next`,
        {
          questionId: currentQuestion.id,
          needsSupport,
          answer: answers[currentQuestion.id],
          context: settings?.context,
        },
        AbortSignal.timeout(20000),
      );
      if (!data.questions?.[activeQuestion + 1])
        throw Error("Could not load a follow-up.");
      setSession({ ...session, questions: data.questions });
      setActiveQuestion(activeQuestion + 1);
    });
  }

  function completeInterview() {
    if (!session || answeredCount !== session.totalQuestions) return;
    void request(async () => {
      const data = await api<{ evaluation: InterviewResult }>(
        `interview/${session.id}/complete`,
        {
          answers: session.questions.map((q) => ({
            questionId: q.id,
            answer: answers[q.id].trim(),
          })),
          context: settings?.context,
        },
        AbortSignal.timeout(60000),
      );
      setResult(data.evaluation);
    });
  }

  const reset = () => {
    setEnded(false);
    setClips([]);
    configure(
      (previous) =>
        previous && {
          ...previous,
          video: false,
          record: false,
          startMuted: false,
        },
    );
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
        <Recordings
          clips={clips
            .filter((c) => c.sessionId === session.id)
            .map((c) => c.blob)}
        />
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
  if (session && currentQuestion && settings) {
    const complete = answeredCount === session.totalQuestions;
    if (ended) {
      return (
        <main className="mx-auto my-12 max-w-xl rounded-3xl border border-border bg-white p-7 text-ink">
          <h1 className="font-display text-2xl font-bold">
            {complete ? "Interview finished" : "Interview paused"}
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-soft">
            Camera and microphone are off.{" "}
            {complete && loading && "Preparing your feedback…"}
            {settings.record &&
              settings.video &&
              !complete &&
              " Recording will resume when you rejoin."}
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
        settings={settings}
        onClip={onClip}
        updateSettings={configure}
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
        end={(muted) => {
          configure({ ...settings, startMuted: muted });
          setEnded(true);
          if (complete) void completeInterview();
        }}
      />
    );
  }

  return (
    <Setup
      initial={settings}
      start={startInterview}
      busy={loading}
      error={error}
    />
  );
}

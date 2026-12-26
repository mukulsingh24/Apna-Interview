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
  source?: { label: string; url: string };
  difficulty?: string;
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

  const responses = (session?.questions ?? []).flatMap((q) => {
    const answer = answers[q.id]?.trim();
    return answer
      ? [{ questionId: q.id, question: q.question, answer, source: q.source }]
      : [];
  });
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

  function submitAnswer() {
    if (!session || !currentQuestion || !answers[currentQuestion.id]?.trim())
      return;
    if (activeQuestion + 1 === session.totalQuestions)
      return completeInterview();
    void request(async () => {
      const data = await api<{ questions: InterviewQuestion[] }>(
        `interview/${session.id}/next`,
        {
          questionId: currentQuestion.id,
          answer: answers[currentQuestion.id],
          context: settings?.context,
        },
        AbortSignal.timeout(35000),
      );
      if (!data.questions?.[activeQuestion + 1])
        throw Error("Could not load a follow-up.");
      setSession({ ...session, questions: data.questions });
      setActiveQuestion(activeQuestion + 1);
    });
  }

  function completeInterview() {
    if (!session || loading) return;
    if (!responses.length) return reset();
    setEnded(true);
    void request(async () => {
      const data = await api<{ evaluation: InterviewResult }>(
        `interview/${session.id}/complete`,
        {
          answers: responses.map(({ questionId, answer }) => ({
            questionId,
            answer,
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
          <p>
            Interview review · {responses.length} of {session.totalQuestions}{" "}
            answered · {formatTime(elapsed)}
          </p>
          <h1>{session.targetRole}</h1>
          <button className="action mt-3" onClick={reset}>
            <FiRotateCcw />
            Start another interview
          </button>
        </header>
        <Recordings
          clips={clips
            .filter((c) => c.sessionId === session.id)
            .map((c) => c.blob)}
        />
        <Review result={result} answers={responses} />
      </main>
    );
  if (session && currentQuestion && settings) {
    if (ended) {
      return (
        <main className="mx-auto my-12 max-w-xl rounded-3xl border border-border bg-white p-7 text-ink">
          <h1 className="font-display text-2xl font-bold">
            {loading ? "Preparing your feedback…" : "Interview ended"}
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-soft" role="status">
            Camera and microphone are off. Your review covers {responses.length}{" "}
            of {session.totalQuestions} questions.
          </p>
          {error && (
            <>
              <p role="alert" className="mt-4 text-sm text-red-700">
                {error}
              </p>
              <button
                className="action mt-4"
                disabled={loading}
                onClick={completeInterview}
              >
                Retry scoring
              </button>
            </>
          )}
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
        submit={submitAnswer}
        end={completeInterview}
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

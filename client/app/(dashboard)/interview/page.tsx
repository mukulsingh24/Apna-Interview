"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FiRotateCcw } from "react-icons/fi";
import { api } from "@/components/dashboard/api";
import Review, { type InterviewResult } from "@/components/interview/Review";
import InterviewRoom from "@/components/interview/InterviewRoom";
import Setup, { type Settings } from "@/components/interview/Setup";
import Recordings from "@/components/interview/Recordings";
import type { FaceState } from "@/components/interview/facePresence";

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
  const inFlight = useRef<Promise<void> | null>(null);
  const [missed, setMissed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [face, setFace] = useState<FaceState>("checking");

  useEffect(() => {
    if (!session || result || ended || face !== "visible") return;
    const clock = window.setInterval(
      () => setElapsed((seconds) => seconds + 1),
      1000,
    );
    return () => window.clearInterval(clock);
  }, [session, result, ended, face]);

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

  function submitAnswer(value: string, silent = false) {
    if (
      face !== "visible" ||
      !session ||
      !currentQuestion ||
      loading ||
      (!value.trim() && !silent)
    )
      return;
    if (activeQuestion + 1 === session.totalQuestions)
      return completeInterview(Promise.resolve(value));
    inFlight.current = request(async () => {
      const data = await api<{ questions: InterviewQuestion[] }>(
        `interview/${session.id}/next`,
        {
          questionId: currentQuestion.id,
          answer: value,
          silent,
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

  function completeInterview(finalAnswer?: Promise<string>) {
    if (!session || !currentQuestion) return;
    setEnded(true);
    setLoading(true);
    setError("");
    // Unmount the camera immediately, then drain the current voice turn and
    // any in-flight grade before asking the server for the review.
    void (async () => {
      let last = "";
      try {
        last = (await finalAnswer)?.trim() ?? "";
      } catch {
        setMissed(true);
      }
      await inFlight.current;
      const collected = responses.map(({ questionId, answer }) => ({
        questionId,
        answer,
      }));
      if (last && !collected.some((a) => a.questionId === currentQuestion.id)) {
        collected.push({ questionId: currentQuestion.id, answer: last });
        setAnswers((previous) => ({ ...previous, [currentQuestion.id]: last }));
      }
      if (!collected.length) {
        setLoading(false);
        setError("");
        return;
      }
      await request(async () => {
        const data = await api<{ evaluation: InterviewResult }>(
          `interview/${session.id}/complete`,
          { answers: collected, context: settings?.context },
          AbortSignal.timeout(60000),
        );
        setResult(data.evaluation);
      });
    })();
  }

  const reset = () => {
    setEnded(false);
    setClips([]);
    inFlight.current = null;
    setMissed(false);
    configure((previous) => previous && { ...previous, video: true });
    setSession(null);
    setResult(null);
    setAnswers({});
    setActiveQuestion(0);
    setError("");
    setElapsed(0);
    setFace("checking");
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
        {missed && (
          <p role="alert" className="mb-4">
            The last answer couldn’t be transcribed. Only captured answers are
            scored.
          </p>
        )}
        <Review
          result={result}
          answers={responses}
          sessionId={session.id}
          onUpdate={setResult}
        />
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
            Camera and microphone are off.{" "}
            {loading
              ? "Checking your recorded answers…"
              : !responses.length
                ? "No spoken answers could be transcribed, so there’s no score. Check your microphone and connection before trying again."
                : responses.length + " answers captured."}
          </p>
          {!loading && (
            <Recordings
              clips={clips
                .filter((c) => c.sessionId === session.id)
                .map((c) => c.blob)}
            />
          )}
          {!loading && !responses.length && (
            <button className="action mt-4" onClick={reset}>
              Start another interview
            </button>
          )}
          {error && (
            <>
              <p role="alert" className="mt-4 text-sm text-red-700">
                {error}
              </p>
              <button
                className="action mt-4"
                disabled={loading}
                onClick={() => completeInterview()}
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
        face={face}
        setFace={setFace}
        settings={settings}
        onClip={onClip}
        updateSettings={configure}
        index={activeQuestion}
        time={formatTime(elapsed)}
        answer={answers[currentQuestion.id] ?? ""}
        save={(value) =>
          setAnswers((previous) => ({
            ...previous,
            [currentQuestion.id]: value,
          }))
        }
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

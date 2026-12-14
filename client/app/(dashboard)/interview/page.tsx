"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FiAward,
  FiBarChart2,
  FiCheck,
  FiChevronRight,
  FiCompass,
  FiCpu,
  FiMic,
  FiMessageCircle,
  FiRotateCcw,
} from "react-icons/fi";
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
type QuestionFeedback = { questionId: number; score: number; feedback: string };
type InterviewResult = {
  overallScore: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendedTopics: string[];
  questionFeedback: QuestionFeedback[];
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

function ScoreOrb({ score }: { score: number }) {
  const color = score >= 80 ? "#42d2b2" : score >= 60 ? "#f5b44c" : "#fb8879";
  return (
    <div
      className="relative flex h-40 w-40 items-center justify-center rounded-full"
      style={{
        background: `conic-gradient(${color} ${score * 3.6}deg, rgba(255,255,255,.15) 0deg)`,
      }}
    >
      <div className="flex h-31 w-31 flex-col items-center justify-center rounded-full bg-[#191932]">
        <strong className="font-display text-4xl text-white">{score}</strong>
        <span className="mt-1 text-[10px] font-bold uppercase tracking-[.14em] text-white/55">
          out of 100
        </span>
      </div>
    </div>
  );
}

export default function InterviewPage() {
  const [targetRole, setTargetRole] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [interviewType, setInterviewType] = useState<
    "Technical" | "Behavioral" | "Mixed"
  >("Mixed");
  const [totalQuestions, setTotalQuestions] = useState(5);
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
            totalQuestions,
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

  const nextQuestion = async () => {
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

  if (result && session) {
    return (
      <main className="min-h-screen bg-transparent px-4 py-7 text-[#191932] sm:px-6 sm:py-10 lg:px-8">
        <div className="studio-content">
          <header className="banner">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#cdff86]">
              Interview feedback
            </p>
            <div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight">
                  Your interview review
                </h1>
                <p className="mt-2 text-sm text-white/65">
                  {session.targetRole} · {session.interviewType} ·{" "}
                  {session.difficulty} · {formatTime(elapsed)} practiced
                </p>
              </div>
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold transition hover:bg-white/10"
              >
                <FiRotateCcw size={16} /> Practise again
              </button>
            </div>
          </header>
          <section className="mt-6 grid gap-5 lg:grid-cols-[300px_1fr]">
            <aside className="flex flex-col items-center justify-center rounded-[1.25rem] bg-[#191932] p-7 text-center shadow-[0_18px_45px_-28px_rgba(16,42,67,.45)]">
              <p className="text-xs font-bold uppercase tracking-[.14em] text-[#cdff86]">
                Interview score
              </p>
              <div className="mt-5">
                <ScoreOrb score={result.overallScore} />
              </div>
              <p className="mt-5 text-sm text-white/65">
                {result.overallScore >= 80
                  ? "Strong clarity and evidence."
                  : result.overallScore >= 60
                    ? "A promising foundation to refine."
                    : "Keep building fuller, clearer stories."}
              </p>
            </aside>
            <article className="rounded-[1.25rem] border border-[#e2e2f0] bg-white p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ebe8ff] text-[#5140bd]">
                  <FiAward size={19} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.14em] text-[#5243b2]">
                    Coach&apos;s read
                  </p>
                  <h2 className="font-display text-xl font-bold">
                    What to take forward
                  </h2>
                </div>
              </div>
              <p className="mt-6 text-[15px] leading-8 text-[#4b6665]">
                {result.summary}
              </p>
              <div className="mt-7 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-[#f2efff] p-5">
                  <p className="text-xs font-bold uppercase tracking-[.13em] text-[#5243b2]">
                    Keep doing
                  </p>
                  <ul className="mt-3 space-y-3">
                    {result.strengths.length ? (
                      result.strengths.map((item) => (
                        <li
                          key={item}
                          className="flex gap-2 text-sm leading-6 text-[#356157]"
                        >
                          <FiCheck
                            className="mt-1 shrink-0 text-[#159977]"
                            size={14}
                          />
                          {item}
                        </li>
                      ))
                    ) : (
                      <li className="text-sm text-[#356157]">
                        Build an answer structure, then repeat the session.
                      </li>
                    )}
                  </ul>
                </div>
                <div className="rounded-2xl bg-[#fff8ed] p-5">
                  <p className="text-xs font-bold uppercase tracking-[.13em] text-[#a66a1a]">
                    Improve next
                  </p>
                  <ul className="mt-3 space-y-3">
                    {result.weaknesses.length ? (
                      result.weaknesses.map((item) => (
                        <li
                          key={item}
                          className="flex gap-2 text-sm leading-6 text-[#76552b]"
                        >
                          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e19b35]" />
                          {item}
                        </li>
                      ))
                    ) : (
                      <li className="text-sm text-[#76552b]">
                        Continue refining each response with an outcome.
                      </li>
                    )}
                  </ul>
                </div>
              </div>
            </article>
          </section>
          <section className="mt-5 rounded-[1.25rem] border border-[#e2e2f0] bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e9efff] text-[#5974bf]">
                <FiBarChart2 size={18} />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[.13em] text-[#7585aa]">
                  Question review
                </p>
                <h2 className="font-display font-bold">
                  Turn feedback into a better second attempt
                </h2>
              </div>
            </div>
            <div className="mt-6 space-y-4">
              {result.questionFeedback.map((feedback, index) => {
                const question = session.questions.find(
                  (item) => item.id === feedback.questionId,
                );
                return (
                  <article
                    key={feedback.questionId}
                    className="rounded-2xl border border-[#e0e9e5] p-5"
                  >
                    <div className="flex gap-4">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#191932] font-mono-num text-xs font-bold text-[#c8ff77]">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col justify-between gap-2 sm:flex-row">
                          <p className="font-semibold leading-6 text-[#25434b]">
                            {question?.question}
                          </p>
                          <span className="w-fit shrink-0 rounded-full bg-[#edf7f3] px-3 py-1 text-sm font-bold text-[#177761]">
                            {feedback.score}/10
                          </span>
                        </div>
                        <p className="mt-3 text-sm leading-6 text-[#506b66]">
                          {feedback.feedback}
                        </p>
                        <details className="mt-4">
                          <summary className="cursor-pointer text-sm font-bold text-[#5444bd]">
                            Review my answer
                          </summary>
                          <p className="mt-3 rounded-xl bg-[#f7f9f8] p-4 text-sm leading-6 text-[#58716c]">
                            {answers[feedback.questionId]}
                          </p>
                        </details>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="mt-7 flex flex-wrap gap-2 border-t border-[#e4ece8] pt-5">
              {result.recommendedTopics.map((topic) => (
                <span
                  key={topic}
                  className="rounded-full bg-[#edf4ff] px-3 py-1.5 text-sm font-medium text-[#526fae]"
                >
                  {topic}
                </span>
              ))}
            </div>
          </section>
        </div>
      </main>
    );
  }

  if (session && currentQuestion) {
    const complete = answeredCount === session.totalQuestions;
    if (ended) {
      return (
        <main className="mx-auto my-12 max-w-xl rounded-3xl border border-border bg-white p-7 text-ink">
          <h1 className="font-display text-2xl font-bold">Interview ended</h1>
          <p className="mt-3 text-sm leading-6 text-ink-soft">
            Camera and microphone are off. {answeredCount} of{" "}
            {session.totalQuestions} answered.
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
        back={() => {
          setError("");
          setActiveQuestion(activeQuestion - 1);
        }}
        next={nextQuestion}
        end={() => {
          setEnded(true);
          if (complete) void completeInterview();
        }}
      />
    );
  }

  return (
    <main className="min-h-screen bg-transparent px-4 py-7 text-[#191932] sm:px-6 sm:py-10 lg:px-8">
      <div className="studio-content">
        <header className="banner">
          <p>
            <FiMic /> Interview Prep
          </p>
          <h1>Meet your AI interviewer</h1>
          <span>
            Answer aloud or type. Orbit adapts each follow-up to your answers
            and gives you a detailed review.
          </span>
        </header>
        <section className="mt-6 mx-0 rounded-[1.25rem] border border-[#e2e2f0] bg-white p-5 shadow-[0_18px_45px_-28px_rgba(16,42,67,.28)]  sm:p-8">
          <div className="grid gap-7 lg:grid-cols-[1fr_270px]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.14em] text-[#5243b2]">
                Build your session
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold tracking-tight">
                Choose your interview settings
              </h2>
              <label
                htmlFor="target-role"
                className="mt-6 block text-sm font-bold text-[#2f5150]"
              >
                Target role
              </label>
              <input
                id="target-role"
                value={targetRole}
                onChange={(event) => setTargetRole(event.target.value)}
                maxLength={120}
                placeholder="e.g. Backend Developer"
                className="mt-2 w-full rounded-xl border border-[#dfdeef] bg-[#fbfdfc] px-4 py-3.5 text-[15px] text-[#193945] outline-none transition placeholder:text-[#95a7a2] focus:border-[#36aa90] focus:ring-4 focus:ring-[#c8ff77]/15"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {roles.map((role) => (
                  <button
                    type="button"
                    key={role}
                    onClick={() => setTargetRole(role)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${targetRole === role ? "bg-[#191932] text-white" : "bg-[#f3f3fa] text-[#514b75] hover:bg-[#e8e4ff]"}`}
                  >
                    {role}
                  </button>
                ))}
              </div>
              <div className="mt-7">
                <p className="text-sm font-bold text-[#2f5150]">
                  Interview focus
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {modes.map(({ value, label, copy, icon: Icon }) => (
                    <button
                      type="button"
                      key={value}
                      onClick={() => setInterviewType(value)}
                      className={`rounded-2xl border p-4 text-left transition ${interviewType === value ? "border-[#8062fa] bg-[#f2efff] shadow-sm" : "border-[#dce7e2] hover:border-[#a8d5c7]"}`}
                    >
                      <Icon
                        className={
                          interviewType === value
                            ? "text-[#6754de]"
                            : "text-[#78908a]"
                        }
                        size={19}
                      />
                      <p className="mt-3 font-display text-sm font-bold">
                        {label}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-ink-soft">
                        {copy}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
              <div className="mt-7 grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-sm font-bold text-[#2f5150]">Difficulty</p>
                  <div className="mt-3 flex rounded-xl bg-[#eef5f2] p-1">
                    {["Easy", "Medium", "Hard"].map((level) => (
                      <button
                        type="button"
                        key={level}
                        onClick={() => setDifficulty(level)}
                        className={`flex-1 rounded-lg px-2 py-2 text-xs font-bold transition ${difficulty === level ? "bg-white text-[#191932] shadow-sm" : "text-ink-soft"}`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="question-count"
                    className="text-sm font-bold text-[#2f5150]"
                  >
                    Questions
                  </label>
                  <select
                    id="question-count"
                    value={totalQuestions}
                    onChange={(event) =>
                      setTotalQuestions(Number(event.target.value))
                    }
                    className="mt-3 w-full rounded-xl border border-[#dfdeef] bg-[#fbfdfc] px-4 py-2.5 text-sm font-semibold text-[#31534f] outline-none"
                  >
                    <option value={3}>3 · quick warm-up</option>
                    <option value={5}>5 · focused practice</option>
                    <option value={7}>7 · full rehearsal</option>
                    <option value={10}>10 · deep session</option>
                  </select>
                </div>
              </div>
              {error && (
                <p
                  role="alert"
                  className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={startInterview}
                disabled={loading || !targetRole.trim()}
                className="action mt-7 w-full"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />{" "}
                    Preparing your room…
                  </>
                ) : (
                  <>
                    Start voice interview <FiChevronRight size={18} />
                  </>
                )}
              </button>
            </div>
            <aside className="rounded-[1.5rem] bg-[#191932] p-6 text-white">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#c8ff77] text-[#191932]">
                <FiMic size={20} />
              </span>
              <h3 className="font-display mt-5 text-xl font-bold">
                Before you join
              </h3>
              <ul className="mt-6 space-y-5 text-sm leading-6 text-white/70">
                <li className="flex gap-3">
                  <span className="font-mono-num text-[#cdff86]">01</span>Allow
                  camera and microphone access when prompted.
                </li>
                <li className="flex gap-3">
                  <span className="font-mono-num text-[#cdff86]">02</span>Wait
                  for “Listening” before speaking. Use Replay to hear a question
                  again.
                </li>
                <li className="flex gap-3">
                  <span className="font-mono-num text-[#cdff86]">03</span>Pause
                  for three seconds or select Next to submit your answer. Say “I
                  don’t know” to move on.
                </li>
              </ul>
              <p className="mt-8 border-t border-white/10 pt-5 text-xs leading-5 text-white/75">
                Face tracking runs on this device. Your browser may send audio
                to its speech service. Your transcript is sent after each turn
                for follow-ups and saved for the final review.
              </p>
            </aside>
          </div>
        </section>
      </div>
    </main>
  );
}

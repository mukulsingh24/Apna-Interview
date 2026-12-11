"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FiArrowLeft,
  FiArrowRight,
  FiAward,
  FiBarChart2,
  FiCheck,
  FiChevronRight,
  FiClock,
  FiCompass,
  FiCpu,
  FiEdit3,
  FiMessageCircle,
  FiRotateCcw,
} from "react-icons/fi";
import { auth } from "@/app/firebase/firebase";

type InterviewQuestion = { id: number; question: string };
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

const roles = ["Frontend Developer", "Backend Developer", "Full-stack Developer", "Data Analyst", "Product Designer", "Software Engineer"];
const modes = [
  { value: "Technical", label: "Technical", copy: "Systems, debugging, decisions", icon: FiCpu },
  { value: "Behavioral", label: "Behavioral", copy: "Stories, ownership, communication", icon: FiMessageCircle },
  { value: "Mixed", label: "Mixed", copy: "A realistic blend", icon: FiCompass },
] as const;

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function ScoreOrb({ score }: { score: number }) {
  const color = score >= 80 ? "#42d2b2" : score >= 60 ? "#f5b44c" : "#fb8879";
  return <div className="relative flex h-40 w-40 items-center justify-center rounded-full" style={{ background: `conic-gradient(${color} ${score * 3.6}deg, rgba(255,255,255,.15) 0deg)` }}><div className="flex h-31 w-31 flex-col items-center justify-center rounded-full bg-[#102a43]"><strong className="font-display text-4xl text-white">{score}</strong><span className="mt-1 text-[10px] font-bold uppercase tracking-[.14em] text-white/55">out of 100</span></div></div>;
}

export default function InterviewPage() {
  const [targetRole, setTargetRole] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [interviewType, setInterviewType] = useState<"Technical" | "Behavioral" | "Mixed">("Mixed");
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [activeQuestion, setActiveQuestion] = useState(0);
  const [result, setResult] = useState<InterviewResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!session || result) return;
    const clock = window.setInterval(() => setElapsed((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(clock);
  }, [session, result]);

  const answeredCount = useMemo(() => Object.values(answers).filter((answer) => answer.trim()).length, [answers]);
  const currentQuestion = session?.questions[activeQuestion];

  const startInterview = async () => {
    if (!targetRole.trim()) { setError("Add the role you want to practise for first."); return; }
    setLoading(true); setError("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again before starting practice.");
      const token = await user.getIdToken();
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/interview/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ targetRole: targetRole.trim(), difficulty, interviewType, totalQuestions }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || data.message || "Could not create an interview.");
      setSession(data.session);
      setAnswers({}); setActiveQuestion(0); setElapsed(0);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create an interview.");
    } finally { setLoading(false); }
  };

  const completeInterview = async () => {
    if (!session) return;
    if (answeredCount !== session.questions.length) { setError("Answer every question before asking for feedback."); return; }
    setLoading(true); setError("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again before scoring your practice.");
      const token = await user.getIdToken();
      const payload = session.questions.map((question) => ({ questionId: question.id, question: question.question, answer: answers[question.id]?.trim() || "" }));
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/interview/${session.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ answers: payload }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || data.message || "Could not score this practice.");
      setResult(data.evaluation);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not score this practice.");
    } finally { setLoading(false); }
  };

  const reset = () => { setSession(null); setResult(null); setAnswers({}); setActiveQuestion(0); setError(""); setElapsed(0); };

  if (result && session) {
    return (
      <main className="min-h-screen bg-[#f7f6f1] px-4 py-7 text-[#102a43] sm:px-6 sm:py-10 lg:px-8"><div className="mx-auto max-w-[1100px]">
        <header className="rounded-[2rem] bg-[#102a43] px-6 py-8 text-white sm:px-9"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#79eed5]">Practice debrief</p><div className="mt-3 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><h1 className="font-display text-3xl font-bold tracking-tight">Your interview review.</h1><p className="mt-2 text-sm text-white/65">{session.targetRole} · {session.interviewType} · {session.difficulty} · {formatTime(elapsed)} practised</p></div><button type="button" onClick={reset} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold transition hover:bg-white/10"><FiRotateCcw size={16} /> Practise again</button></div></header>
        <section className="mt-6 grid gap-5 lg:grid-cols-[300px_1fr]"><aside className="flex flex-col items-center justify-center rounded-[1.75rem] bg-[#102a43] p-7 text-center shadow-[0_18px_45px_-28px_rgba(16,42,67,.45)]"><p className="text-xs font-bold uppercase tracking-[.14em] text-[#79eed5]">Practice score</p><div className="mt-5"><ScoreOrb score={result.overallScore} /></div><p className="mt-5 text-sm text-white/65">{result.overallScore >= 80 ? "Strong clarity and evidence." : result.overallScore >= 60 ? "A promising foundation to refine." : "Keep building fuller, clearer stories."}</p></aside><article className="rounded-[1.75rem] border border-[#d7e6e0] bg-[#fffdf8] p-6 sm:p-8"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ddf7ef] text-[#0f766e]"><FiAward size={19} /></span><div><p className="text-xs font-bold uppercase tracking-[.14em] text-[#19816d]">Coach&apos;s read</p><h2 className="font-display text-xl font-bold">What to take forward</h2></div></div><p className="mt-6 text-[15px] leading-8 text-[#4b6665]">{result.summary}</p><div className="mt-7 grid gap-4 sm:grid-cols-2"><div className="rounded-2xl bg-[#effbf6] p-5"><p className="text-xs font-bold uppercase tracking-[.13em] text-[#19816d]">Keep doing</p><ul className="mt-3 space-y-3">{result.strengths.length ? result.strengths.map((item) => <li key={item} className="flex gap-2 text-sm leading-6 text-[#356157]"><FiCheck className="mt-1 shrink-0 text-[#159977]" size={14} />{item}</li>) : <li className="text-sm text-[#356157]">Build an answer structure, then repeat the session.</li>}</ul></div><div className="rounded-2xl bg-[#fff8ed] p-5"><p className="text-xs font-bold uppercase tracking-[.13em] text-[#a66a1a]">Improve next</p><ul className="mt-3 space-y-3">{result.weaknesses.length ? result.weaknesses.map((item) => <li key={item} className="flex gap-2 text-sm leading-6 text-[#76552b]"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e19b35]" />{item}</li>) : <li className="text-sm text-[#76552b]">Continue refining each response with an outcome.</li>}</ul></div></div></article></section>
        <section className="mt-5 rounded-[1.75rem] border border-[#d7e6e0] bg-[#fffdf8] p-6 sm:p-8"><div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e9efff] text-[#5974bf]"><FiBarChart2 size={18} /></span><div><p className="text-xs font-bold uppercase tracking-[.13em] text-[#7585aa]">Question review</p><h2 className="font-display font-bold">Turn feedback into a better second attempt</h2></div></div><div className="mt-6 space-y-4">{result.questionFeedback.map((feedback, index) => { const question = session.questions.find((item) => item.id === feedback.questionId); return <article key={feedback.questionId} className="rounded-2xl border border-[#e0e9e5] p-5"><div className="flex gap-4"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#102a43] font-mono-num text-xs font-bold text-[#4ce0c1]">{index + 1}</span><div className="min-w-0 flex-1"><div className="flex flex-col justify-between gap-2 sm:flex-row"><p className="font-semibold leading-6 text-[#25434b]">{question?.question}</p><span className="w-fit shrink-0 rounded-full bg-[#edf7f3] px-3 py-1 text-sm font-bold text-[#177761]">{feedback.score}/10</span></div><p className="mt-3 text-sm leading-6 text-[#506b66]">{feedback.feedback}</p><details className="mt-4"><summary className="cursor-pointer text-sm font-bold text-[#0e806a]">Review my answer</summary><p className="mt-3 rounded-xl bg-[#f7f9f8] p-4 text-sm leading-6 text-[#58716c]">{answers[feedback.questionId]}</p></details></div></div></article>; })}</div><div className="mt-7 flex flex-wrap gap-2 border-t border-[#e4ece8] pt-5">{result.recommendedTopics.map((topic) => <span key={topic} className="rounded-full bg-[#edf4ff] px-3 py-1.5 text-sm font-medium text-[#526fae]">{topic}</span>)}</div></section>
      </div></main>
    );
  }

  if (session && currentQuestion) {
    const progress = ((activeQuestion + (answers[currentQuestion.id]?.trim() ? 1 : 0)) / session.questions.length) * 100;
    return (
      <main className="min-h-screen bg-[#f7f6f1] px-4 py-7 text-[#102a43] sm:px-6 sm:py-10 lg:px-8"><div className="mx-auto max-w-[1080px]">
        <header className="rounded-[1.75rem] bg-[#102a43] px-6 py-6 text-white sm:px-8"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[.15em] text-[#79eed5]">Mock room</p><h1 className="font-display mt-1 text-2xl font-bold">{session.targetRole}</h1></div><div className="flex items-center gap-3"><span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white/75">{session.interviewType}</span><span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-mono-num text-xs font-bold text-[#a3f6e3]"><FiClock size={13} /> {formatTime(elapsed)}</span></div></div><div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#4ce0c1] transition-all" style={{ width: `${progress}%` }} /></div></header>
        <div className="mt-5 grid gap-5 lg:grid-cols-[190px_1fr]"><aside className="rounded-[1.5rem] border border-[#d7e6e0] bg-[#fffdf8] p-4"><p className="px-2 text-xs font-bold uppercase tracking-[.13em] text-[#748984]">Question map</p><div className="mt-3 grid grid-cols-5 gap-2 lg:grid-cols-1">{session.questions.map((question, index) => <button type="button" key={question.id} onClick={() => setActiveQuestion(index)} className={`flex h-9 items-center justify-center rounded-lg text-xs font-bold transition lg:justify-start lg:gap-3 lg:px-3 ${index === activeQuestion ? "bg-[#102a43] text-white" : answers[question.id]?.trim() ? "bg-[#ddf7ef] text-[#137760]" : "bg-[#f4f7f5] text-[#6f837d] hover:bg-[#ebf5f1]"}`}><span>{index + 1}</span><span className="hidden truncate lg:inline">{answers[question.id]?.trim() ? "Answered" : "Pending"}</span></button>)}</div><p className="mt-5 px-2 text-xs leading-5 text-[#869892]">Drafts stay editable until you finish the session.</p></aside>
          <section className="rounded-[1.75rem] border border-[#d7e6e0] bg-[#fffdf8] p-5 shadow-[0_18px_45px_-30px_rgba(16,42,67,.25)] sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><span className="rounded-full bg-[#ddf7ef] px-3 py-1.5 text-xs font-bold uppercase tracking-[.13em] text-[#137760]">Question {activeQuestion + 1} of {session.questions.length}</span><span className="text-sm font-semibold text-[#70847e]">{answers[currentQuestion.id]?.trim().split(/\s+/).filter(Boolean).length || 0} words</span></div><h2 className="font-display mt-6 text-2xl font-bold leading-9 tracking-tight text-[#163642]">{currentQuestion.question}</h2><div className="mt-6 rounded-xl border-l-4 border-[#4ce0c1] bg-[#effbf7] px-4 py-3 text-sm leading-6 text-[#477168]"><strong className="text-[#174b43]">Practice cue: </strong>{session.interviewType === "Behavioral" ? "Use a concise Situation → Action → Result story. Put your own contribution at the centre." : "State your assumptions, walk through the decision, and name how you would validate the outcome."}</div><textarea value={answers[currentQuestion.id] ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, [currentQuestion.id]: event.target.value }))} rows={10} maxLength={6000} placeholder="Write your response as if you are in the interview…" className="mt-6 w-full resize-y rounded-2xl border border-[#d8e5e0] bg-[#fbfdfc] px-4 py-4 text-[15px] leading-7 text-[#1e3d46] outline-none transition placeholder:text-[#9aaca7] focus:border-[#36aa90] focus:ring-4 focus:ring-[#4ce0c1]/15" />{error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}<div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><button type="button" disabled={activeQuestion === 0} onClick={() => { setActiveQuestion((current) => current - 1); setError(""); }} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d5e2dd] px-4 py-3 text-sm font-bold text-[#4e6862] transition hover:bg-[#f1f8f5] disabled:cursor-not-allowed disabled:opacity-40"><FiArrowLeft size={16} /> Previous</button>{activeQuestion === session.questions.length - 1 ? <button type="button" onClick={completeInterview} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#102a43] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#163a5f] disabled:cursor-not-allowed disabled:bg-[#b6c2bf]">{loading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Scoring practice…</> : <>Finish &amp; review <FiAward size={16} /></>}</button> : <button type="button" onClick={() => { if (!answers[currentQuestion.id]?.trim()) { setError("Write a short response before moving on."); return; } setError(""); setActiveQuestion((current) => current + 1); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#102a43] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#163a5f]">Next question <FiArrowRight size={16} /></button>}</div></section></div>
      </div></main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f6f1] px-4 py-7 text-[#102a43] sm:px-6 sm:py-10 lg:px-8"><div className="mx-auto max-w-[1080px]">
      <header className="relative overflow-hidden rounded-[2rem] bg-[#102a43] px-6 py-9 text-white sm:px-9 sm:py-11"><div className="pointer-events-none absolute -right-14 -top-18 h-64 w-64 rounded-full bg-[#4ce0c1]/25 blur-3xl" /><div className="relative max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#79eed5]">Interview room</p><h1 className="font-display mt-4 text-3xl font-bold tracking-tight sm:text-5xl">Practise the conversation, not just the answer.</h1><p className="mt-4 text-sm leading-7 text-white/70 sm:text-base">Build a realistic question set, answer in your own words, and get a focused debrief. AI enriches the session when configured; local practice is always available.</p></div></header>
      <section className="-mt-5 mx-0 rounded-[1.75rem] border border-[#d7e6e0] bg-[#fffdf8] p-5 shadow-[0_18px_45px_-28px_rgba(16,42,67,.28)] sm:-mt-6 sm:mx-5 sm:p-8"><div className="grid gap-7 lg:grid-cols-[1fr_270px]"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-[#19816d]">Build your session</p><h2 className="font-display mt-1 text-2xl font-bold tracking-tight">Start with the role in front of you.</h2><label className="mt-6 block text-sm font-bold text-[#2f5150]">Target role</label><input value={targetRole} onChange={(event) => setTargetRole(event.target.value)} maxLength={120} placeholder="e.g. Backend Developer" className="mt-2 w-full rounded-xl border border-[#d8e5e0] bg-[#fbfdfc] px-4 py-3.5 text-[15px] text-[#193945] outline-none transition placeholder:text-[#95a7a2] focus:border-[#36aa90] focus:ring-4 focus:ring-[#4ce0c1]/15" /><div className="mt-3 flex flex-wrap gap-2">{roles.map((role) => <button type="button" key={role} onClick={() => setTargetRole(role)} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${targetRole === role ? "bg-[#102a43] text-white" : "bg-[#eff7f4] text-[#477168] hover:bg-[#ddf4eb]"}`}>{role}</button>)}</div><div className="mt-7"><p className="text-sm font-bold text-[#2f5150]">Interview focus</p><div className="mt-3 grid gap-3 sm:grid-cols-3">{modes.map(({ value, label, copy, icon: Icon }) => <button type="button" key={value} onClick={() => setInterviewType(value)} className={`rounded-2xl border p-4 text-left transition ${interviewType === value ? "border-[#57b69e] bg-[#effbf6] shadow-sm" : "border-[#dce7e2] hover:border-[#a8d5c7]"}`}><Icon className={interviewType === value ? "text-[#0d9488]" : "text-[#78908a]"} size={19} /><p className="mt-3 font-display text-sm font-bold">{label}</p><p className="mt-1 text-xs leading-5 text-[#71847f]">{copy}</p></button>)}</div></div><div className="mt-7 grid gap-5 sm:grid-cols-2"><div><p className="text-sm font-bold text-[#2f5150]">Difficulty</p><div className="mt-3 flex rounded-xl bg-[#eef5f2] p-1">{["Easy", "Medium", "Hard"].map((level) => <button type="button" key={level} onClick={() => setDifficulty(level)} className={`flex-1 rounded-lg px-2 py-2 text-xs font-bold transition ${difficulty === level ? "bg-white text-[#102a43] shadow-sm" : "text-[#71847f]"}`}>{level}</button>)}</div></div><div><label className="text-sm font-bold text-[#2f5150]">Questions</label><select value={totalQuestions} onChange={(event) => setTotalQuestions(Number(event.target.value))} className="mt-3 w-full rounded-xl border border-[#d8e5e0] bg-[#fbfdfc] px-4 py-2.5 text-sm font-semibold text-[#31534f] outline-none"><option value={3}>3 · quick warm-up</option><option value={5}>5 · focused practice</option><option value={7}>7 · full rehearsal</option><option value={10}>10 · deep session</option></select></div></div>{error && <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}<button type="button" onClick={startInterview} disabled={loading || !targetRole.trim()} className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl bg-[#102a43] px-5 py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#163a5f] disabled:cursor-not-allowed disabled:translate-y-0 disabled:bg-[#b6c2bf]">{loading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Preparing your room…</> : <>Start mock interview <FiChevronRight size={18} /></>}</button></div><aside className="rounded-[1.5rem] bg-[#102a43] p-6 text-white"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#4ce0c1] text-[#102a43]"><FiEdit3 size={20} /></span><h3 className="font-display mt-5 text-xl font-bold">Practise with intent.</h3><ul className="mt-6 space-y-5 text-sm leading-6 text-white/70"><li className="flex gap-3"><span className="font-mono-num text-[#79eed5]">01</span>Answer in your own words—authentic examples are more memorable.</li><li className="flex gap-3"><span className="font-mono-num text-[#79eed5]">02</span>Use a simple story structure, then name what changed because of your work.</li><li className="flex gap-3"><span className="font-mono-num text-[#79eed5]">03</span>Review, revise, and repeat. Improvement comes from a better second try.</li></ul><p className="mt-8 border-t border-white/10 pt-5 text-xs leading-5 text-white/50">Questions and feedback use Groq when configured. If it is unavailable, the session continues with a private local fallback.</p></aside></div></section>
    </div></main>
  );
}

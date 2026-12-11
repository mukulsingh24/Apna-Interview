import Link from "next/link";
import { FiArrowRight, FiCheckCircle, FiFileText, FiShield, FiTarget } from "react-icons/fi";
import ScoreGauge from "./ScoreGauge";

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#fffdf8] py-16 sm:py-24 lg:py-28">
      <div aria-hidden className="pointer-events-none absolute -left-30 top-18 h-100 w-100 rounded-full bg-[#b9f1e2]/45 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-20 bottom-0 h-105 w-105 rounded-full bg-[#ffddd5]/50 blur-3xl" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 lg:grid-cols-[1.05fr_.95fr] lg:gap-16 lg:px-8">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#c9e9dd] bg-[#effbf6] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#137760]"><FiShield size={13} /> Career preparation, made clear</span>
          <h1 className="font-display mt-6 text-4xl font-bold leading-[1.05] tracking-tight text-[#102a43] sm:text-5xl lg:text-6xl">Build a resume that <span className="text-[#0d9488]">speaks for itself.</span></h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#506a67]">Apna Interview turns your resume into an explainable ATS score, a focused role-match plan, and sharper interview practice—without making up a single claim.</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row"><Link href="/register" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#102a43] px-6 py-3.5 text-[15px] font-bold text-white shadow-[0_14px_28px_-14px_rgba(16,42,67,.55)] transition hover:-translate-y-0.5 hover:bg-[#163a5f]">Start your career studio <FiArrowRight size={17} /></Link><Link href="#how-it-works" className="inline-flex items-center justify-center rounded-xl border border-[#cdded8] bg-white px-6 py-3.5 text-[15px] font-bold text-[#365a58] transition hover:border-[#9cccbf] hover:bg-[#f4fbf8]">See how it works</Link></div>
          <p className="mt-7 flex items-center gap-2 text-sm text-[#66817a]"><FiCheckCircle className="text-[#159977]" size={16} /> ATS scoring runs locally on the backend, not through an online LLM.</p>
        </div>
        <div className="relative animate-float-soft">
          <div className="rounded-[2rem] border border-[#d2e4dd] bg-white/85 p-5 shadow-[0_30px_65px_-30px_rgba(16,42,67,.35)] backdrop-blur sm:p-7">
            <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.13em] text-[#7c918a]">Career studio</p><p className="font-display mt-1 text-lg font-bold text-[#102a43]">Your next opportunity</p></div><span className="rounded-full bg-[#ddf7ef] px-3 py-1.5 text-xs font-bold text-[#137760]">Private scoring</span></div>
            <div className="mt-6 grid gap-4 rounded-2xl bg-[#102a43] p-5 sm:grid-cols-[auto_1fr] sm:items-center"><ScoreGauge score={82} size={96} strokeWidth={8} /><div><p className="font-display text-lg font-bold text-white">A score you can explain</p><p className="mt-1 text-sm leading-6 text-white/65">Structure, skills, evidence, and clarity—shown as usable next steps.</p></div></div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-[#e2ece8] p-4"><FiFileText className="text-[#0d9488]" size={18} /><p className="mt-3 text-sm font-bold text-[#203e49]">Resume lab</p><p className="mt-1 text-xs leading-5 text-[#718680]">Spot the sections ATS tools can read.</p></div><div className="rounded-xl border border-[#e2ece8] p-4"><FiTarget className="text-[#b85a47]" size={18} /><p className="mt-3 text-sm font-bold text-[#203e49]">Role match</p><p className="mt-1 text-xs leading-5 text-[#718680]">Turn a job description into a plan.</p></div></div>
          </div>
        </div>
      </div>
    </section>
  );
}

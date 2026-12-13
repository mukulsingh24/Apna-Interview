"use client";

import { useState } from "react";
import {
  FiAlertCircle,
  FiCheck,
  FiClipboard,
  FiCompass,
  FiFileText,
  FiZap,
} from "react-icons/fi";
import ResumeUpload from "@/components/dashboard/ResumeUpload";
import { Analysis } from "@/types/analysis";

function ScoreRing({ score }: { score: number }) {
  const tone = score >= 80 ? "#38c5a7" : score >= 60 ? "#f5b44c" : "#ff887a";
  return (
    <div
      className="relative flex h-44 w-44 items-center justify-center rounded-full"
      style={{
        background: `conic-gradient(${tone} ${score * 3.6}deg, rgba(255,255,255,0.16) 0deg)`,
      }}
    >
      <div className="flex h-35 w-35 flex-col items-center justify-center rounded-full bg-[#191932]">
        <strong className="font-display text-5xl tracking-tight text-white">
          {score}
        </strong>
        <span className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white/55">
          out of 100
        </span>
      </div>
    </div>
  );
}

export default function ResumeAnalysisPage() {
  const [resumeAnalysis, setResumeAnalysis] = useState<Analysis | null>(null);
  const scoreLabel = !resumeAnalysis
    ? ""
    : resumeAnalysis.atsScore >= 80
      ? "ATS-ready foundation"
      : resumeAnalysis.atsScore >= 60
        ? "Promising foundation"
        : "Clear room to improve";

  return (
    <main className="min-h-screen bg-transparent px-4 py-7 text-[#191932] sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto max-w-[1240px]">
        <header className="hero-band relative overflow-hidden rounded-[1.5rem] bg-[#191932] px-6 py-9 text-white sm:px-10 sm:py-12">
          <div className="pointer-events-none absolute -right-14 -top-18 h-64 w-64 rounded-full bg-[#c8ff77]/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 h-60 w-60 rounded-full bg-[#ff8b7b]/20 blur-3xl" />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#cdff86]">
              <FiCompass size={13} /> Resume Check
            </span>
            <h1 className="font-display mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
              How does your resume score?
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-7 text-white/70 sm:text-base">
              Check for missing sections, readable formatting and evidence of
              your results.
            </p>
          </div>
        </header>

        <div className="mt-6">
          <ResumeUpload onAnalysisComplete={setResumeAnalysis} />
        </div>

        {resumeAnalysis && (
          <section className="animate-fade-up mt-10 space-y-5 pb-18">
            <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
              <aside className="flex flex-col items-center justify-center overflow-hidden rounded-[1.25rem] bg-[#191932] p-8 text-center shadow-[0_18px_45px_-28px_rgba(16,42,67,0.38)]">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#cdff86]">
                  Local ATS score
                </p>
                <div className="mt-5">
                  <ScoreRing score={resumeAnalysis.atsScore} />
                </div>
                <h2 className="font-display mt-5 text-xl font-bold text-white">
                  {scoreLabel}
                </h2>
                <p className="mt-2 max-w-[260px] text-sm leading-6 text-white/65">
                  This result is reproducible from the content in this PDF—not a
                  black-box opinion.
                </p>
              </aside>

              <article className="rounded-[1.25rem] border border-[#e2e2f0] bg-white p-6 shadow-[0_18px_45px_-30px_rgba(16,42,67,0.22)] sm:p-8">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ebe8ff] text-[#5140bd]">
                    <FiZap size={19} />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#5243b2]">
                      What the scan found
                    </p>
                    <h2 className="font-display mt-1 text-xl font-bold text-[#191932]">
                      Your resume at a glance
                    </h2>
                  </div>
                </div>
                <p className="mt-7 max-w-3xl text-[15px] leading-8 text-[#4b6665]">
                  {resumeAnalysis.summary}
                </p>
                <div className="mt-7 flex flex-wrap gap-2">
                  <span className="rounded-full bg-[#eef7f4] px-3 py-1.5 text-xs font-semibold text-[#327367]">
                    Explainable scoring
                  </span>
                  <span className="rounded-full bg-[#eef7f4] px-3 py-1.5 text-xs font-semibold text-[#327367]">
                    No resume LLM upload
                  </span>
                  {resumeAnalysis.fileName && (
                    <span className="rounded-full bg-[#fff3ec] px-3 py-1.5 text-xs font-semibold text-[#a95c4a]">
                      <FiFileText className="mr-1 inline" />{" "}
                      {resumeAnalysis.fileName}
                    </span>
                  )}
                </div>
              </article>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <article className="rounded-[1.5rem] border border-[#cae8dc] bg-[#f5fcf9] p-6 sm:p-7">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#c9f4e6] text-[#08765f]">
                      <FiCheck size={20} />
                    </span>
                    <h2 className="font-display font-bold">
                      Working in your favour
                    </h2>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#5243b2]">
                    {resumeAnalysis.strengths.length} signals
                  </span>
                </div>
                <ul className="mt-6 space-y-4">
                  {resumeAnalysis.strengths.length ? (
                    resumeAnalysis.strengths.map((item) => (
                      <li
                        key={item}
                        className="flex gap-3 text-sm leading-6 text-[#365e57]"
                      >
                        <FiCheck
                          className="mt-1 shrink-0 text-[#159977]"
                          size={15}
                        />
                        {item}
                      </li>
                    ))
                  ) : (
                    <li className="text-sm text-[#52716b]">
                      Upload a text-based PDF to surface strengths.
                    </li>
                  )}
                </ul>
              </article>
              <article className="rounded-[1.5rem] border border-[#f2ddbf] bg-[#fffaf0] p-6 sm:p-7">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ffebc9] text-[#b76810]">
                      <FiAlertCircle size={20} />
                    </span>
                    <h2 className="font-display font-bold">Priority gaps</h2>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#ad6d1b]">
                    {resumeAnalysis.weaknesses.length} to fix
                  </span>
                </div>
                <ul className="mt-6 space-y-4">
                  {resumeAnalysis.weaknesses.length ? (
                    resumeAnalysis.weaknesses.map((item) => (
                      <li
                        key={item}
                        className="flex gap-3 text-sm leading-6 text-[#725328]"
                      >
                        <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e19632]" />
                        {item}
                      </li>
                    ))
                  ) : (
                    <li className="text-sm text-[#725328]">
                      No major gaps were detected from the parsed text.
                    </li>
                  )}
                </ul>
              </article>
            </div>

            <div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
              <article className="rounded-[1.5rem] border border-[#e2e2f0] bg-white p-6 sm:p-7">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e9efff] text-[#536fc4]">
                    <FiClipboard size={18} />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.13em] text-[#7686aa]">
                      Section check
                    </p>
                    <h2 className="font-display font-bold">
                      Add or strengthen
                    </h2>
                  </div>
                </div>
                <div className="mt-6 flex flex-wrap gap-2">
                  {resumeAnalysis.missingSections.length ? (
                    resumeAnalysis.missingSections.map((item) => (
                      <span
                        key={item}
                        className="rounded-full border border-[#e3e2ef] bg-[#f7f9f8] px-3 py-1.5 text-sm text-[#526864]"
                      >
                        {item}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-[#607571]">
                      Core resume sections are present.
                    </span>
                  )}
                </div>
              </article>

              <article className="rounded-[1.5rem] border border-[#e2e2f0] bg-white p-6 sm:p-7">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ffe7df] text-[#b55743]">
                    <FiCompass size={18} />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.13em] text-[#b46b5b]">
                      Action plan
                    </p>
                    <h2 className="font-display font-bold">
                      Make the next edit count
                    </h2>
                  </div>
                </div>
                <ol className="mt-6 space-y-4">
                  {resumeAnalysis.suggestions.map((item, index) => (
                    <li
                      key={item}
                      className="flex gap-4 rounded-xl bg-[#f8faf8] p-4 text-sm leading-6 text-[#46625e]"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#191932] font-mono-num text-xs font-bold text-[#c8ff77]">
                        {index + 1}
                      </span>
                      {item}
                    </li>
                  ))}
                </ol>
              </article>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

"use client";

import { useState } from "react";
import {
  FiAlertCircle,
  FiArrowRight,
  FiCheck,
  FiCompass,
  FiTarget,
} from "react-icons/fi";
import { JobMatchAnalysis } from "@/types/jobMatchAnalysis";
import { auth } from "@/app/firebase/firebase";

interface JobMatchProps {
  resumeText: string;
}

function ScoreMarker({ score }: { score: number }) {
  const tone = score >= 75 ? "#159977" : score >= 50 ? "#d7912d" : "#dd7062";
  return (
    <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#e5edea]">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${score}%`, backgroundColor: tone }}
      />
    </div>
  );
}

export default function JobMatch({ resumeText }: JobMatchProps) {
  const [jobDescription, setJobDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<JobMatchAnalysis | null>(null);
  const [error, setError] = useState("");

  const handleJobMatch = async () => {
    if (!jobDescription.trim()) return;
    setLoading(true);
    setError("");
    try {
      const user = auth.currentUser;
      if (!user)
        throw new Error("Please sign in again before comparing this role.");
      const token = await user.getIdToken();
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/job-match/analyze`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ resumeText, jobDescription }),
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || data.message || "Job match failed.");
      setAnalysis(data.analysis);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Job match failed.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mt-6 space-y-5">
      <article className="rounded-[1.25rem] border border-[#e2e2f0] bg-white p-5 shadow-[0_18px_45px_-30px_rgba(16,42,67,0.25)] sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#ebe8ff] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#5140bd]">
              <FiTarget size={13} /> Local role match
            </span>
            <h2 className="font-display mt-4 text-2xl font-bold tracking-tight text-[#191932]">
              What does this role ask for?
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#657a75]">
              Paste the complete job description. We compare its recognised
              skills and relevant keywords with your uploaded resume without
              sending either to an LLM.
            </p>
          </div>
          <div className="rounded-2xl border border-[#d4e8e1] bg-[#f4fcf9] px-4 py-3 text-sm leading-5 text-[#514b75] lg:max-w-60">
            <strong className="block text-[#174b43]">Honest match only</strong>
            Missing skills are prompts to learn or demonstrate—not keywords to
            add without evidence.
          </div>
        </div>

        <label
          className="mt-7 block text-sm font-bold text-[#294d4c]"
          htmlFor="job-description"
        >
          Job description
        </label>
        <textarea
          id="job-description"
          value={jobDescription}
          onChange={(event) => setJobDescription(event.target.value)}
          placeholder="Paste the role responsibilities, qualifications, and preferred skills…"
          rows={11}
          className="mt-3 w-full resize-y rounded-2xl border border-[#dfdeef] bg-[#fbfdfc] px-4 py-4 text-sm leading-6 text-[#183741] outline-none transition placeholder:text-[#90a39e] focus:border-[#39a88f] focus:ring-4 focus:ring-[#c8ff77]/15"
        />
        <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-[#80928d]">
          <span>
            Skills, responsibilities, and must-haves produce the best result.
          </span>
          <span>{jobDescription.length.toLocaleString()} characters</span>
        </div>
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={handleJobMatch}
          disabled={!jobDescription.trim() || loading}
          className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-[#191932] px-5 py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#163a5f] disabled:cursor-not-allowed disabled:translate-y-0 disabled:bg-[#b6c2bf]"
        >
          {loading ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />{" "}
              Mapping your fit…
            </>
          ) : (
            <>
              Compare with this role <FiArrowRight size={17} />
            </>
          )}
        </button>
      </article>

      {analysis && (
        <div className="animate-fade-up space-y-5 pb-18">
          <article className="rounded-[1.25rem] bg-[#191932] p-6 text-white sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#cdff86]">
                  Role alignment
                </p>
                <h2 className="font-display mt-2 text-4xl font-bold tracking-tight">
                  {analysis.atsScore}
                  <span className="text-xl text-white/45">/100</span>
                </h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-white/70">
                {analysis.atsScore >= 75
                  ? "Strong overlap. Make your supporting evidence easy to scan."
                  : analysis.atsScore >= 50
                    ? "There is a useful foundation. Focus your next edits on the biggest gaps below."
                    : "This role needs a different or better-evidenced skill set. Start with the practical gaps below."}
              </p>
            </div>
            <div className="mt-6">
              <ScoreMarker score={analysis.atsScore} />
            </div>
          </article>

          <div className="grid gap-5 md:grid-cols-2">
            <article className="rounded-[1.5rem] border border-[#cce9dc] bg-[#f4fcf9] p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-[#174b43]">
                  Already aligned
                </h2>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#5243b2]">
                  {analysis.matchedSkills.length} skills
                </span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {analysis.matchedSkills.length ? (
                  analysis.matchedSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#d9f6e9] px-3 py-1.5 text-sm font-medium text-[#18735f]"
                    >
                      <FiCheck size={14} /> {skill}
                    </span>
                  ))
                ) : (
                  <p className="text-sm text-[#58736d]">
                    No recognised job skills were directly found in the uploaded
                    resume.
                  </p>
                )}
              </div>
            </article>
            <article className="rounded-[1.5rem] border border-[#f1debd] bg-[#fffaf0] p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-[#715020]">
                  Gaps to plan for
                </h2>
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#a96817]">
                  {analysis.missingSkills.length} skills
                </span>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {analysis.missingSkills.length ? (
                  analysis.missingSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#fff0d3] px-3 py-1.5 text-sm font-medium text-[#9b641a]"
                    >
                      <FiAlertCircle size={14} /> {skill}
                    </span>
                  ))
                ) : (
                  <p className="text-sm text-[#715020]">
                    No major recognised skill gaps were found.
                  </p>
                )}
              </div>
            </article>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <article className="rounded-[1.5rem] border border-[#e2e2f0] bg-white p-6">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#655bb5]">
                Language check
              </p>
              <h2 className="font-display mt-1 font-bold text-[#191932]">
                Keywords in place
              </h2>
              <div className="mt-5 flex flex-wrap gap-2">
                {analysis.matchedKeywords.length ? (
                  analysis.matchedKeywords.map((keyword) => (
                    <span
                      key={keyword}
                      className="rounded-lg bg-[#eef4ff] px-3 py-1.5 text-sm text-[#5272a8]"
                    >
                      {keyword}
                    </span>
                  ))
                ) : (
                  <p className="text-sm text-[#637670]">
                    No role-specific keywords were matched.
                  </p>
                )}
              </div>
              <h3 className="mt-7 text-sm font-bold text-[#7b5630]">
                Terms missing from your current resume
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {analysis.missingKeywords.length ? (
                  analysis.missingKeywords.map((keyword) => (
                    <span
                      key={keyword}
                      className="rounded-lg bg-[#fff3e7] px-3 py-1.5 text-sm text-[#a56838]"
                    >
                      {keyword}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-[#637670]">
                    Nothing significant is missing.
                  </span>
                )}
              </div>
            </article>
            <article className="rounded-[1.5rem] border border-[#e2e2f0] bg-white p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ffe7df] text-[#b55743]">
                  <FiCompass size={18} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#b46b5b]">
                    Next move
                  </p>
                  <h2 className="font-display font-bold text-[#191932]">
                    Improve the evidence
                  </h2>
                </div>
              </div>
              <ol className="mt-6 space-y-3">
                {analysis.suggestions.map((suggestion, index) => (
                  <li
                    key={suggestion}
                    className="flex gap-3 rounded-xl bg-[#f8faf8] p-3.5 text-sm leading-6 text-[#49635f]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#191932] font-mono-num text-xs font-bold text-[#c8ff77]">
                      {index + 1}
                    </span>
                    {suggestion}
                  </li>
                ))}
              </ol>
            </article>
          </div>
        </div>
      )}
    </section>
  );
}

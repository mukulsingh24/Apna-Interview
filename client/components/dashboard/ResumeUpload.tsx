"use client";

import { auth } from "@/app/firebase/firebase";
import { DragEvent, useRef, useState } from "react";
import { FiCheckCircle, FiFileText, FiShield, FiUploadCloud } from "react-icons/fi";
import { Analysis } from "@/types/analysis";

interface ResumeUploadProps {
  onAnalysisComplete: (analysis: Analysis) => void;
  onResumeTextExtracted: (resumeText: string) => void;
}

export default function ResumeUpload({ onAnalysisComplete, onResumeTextExtracted }: ResumeUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const chooseFile = (candidate?: File) => {
    if (!candidate) return;
    if (candidate.type !== "application/pdf" && !candidate.name.toLowerCase().endsWith(".pdf")) {
      setError("Choose a PDF resume so the text can be analysed reliably.");
      return;
    }
    if (candidate.size > 5 * 1024 * 1024) {
      setError("This file is over the 5 MB limit. Export a smaller PDF and try again.");
      return;
    }
    setFile(candidate);
    setError("");
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    chooseFile(event.dataTransfer.files?.[0]);
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setError("");
    setLoading(true);

    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again before analysing a resume.");

      const token = await user.getIdToken();
      const formData = new FormData();
      formData.append("resume", file);
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/resume/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || data.message || "Resume analysis failed.");

      onAnalysisComplete(data.analysis);
      onResumeTextExtracted(data.resumeText);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Resume analysis failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-[1.75rem] border border-[#d7e6e0] bg-[#fffdf8] shadow-[0_18px_45px_-28px_rgba(16,42,67,0.28)]">
      <div className="grid lg:grid-cols-[1fr_280px]">
        <div className="p-5 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-[#ddf7ef] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.13em] text-[#0f766e]">
                <FiShield size={13} /> Local ATS engine
              </span>
              <h2 className="font-display mt-4 text-2xl font-bold tracking-tight text-[#102a43]">Give your resume a real check-up.</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#617670]">Your score is generated from an explainable server-side rubric, not an online LLM. Nothing is invented; every recommendation is based on what the PDF contains.</p>
            </div>
            {file && <span className="inline-flex items-center gap-2 rounded-full border border-[#b9e6d8] bg-[#f2fcf8] px-3 py-1.5 text-xs font-semibold text-[#167760]"><FiCheckCircle size={14} /> Ready</span>}
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(event) => event.key === "Enter" && inputRef.current?.click()}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`mt-7 flex min-h-55 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 text-center transition ${
              dragging ? "border-[#0d9488] bg-[#e6faf3]" : file ? "border-[#86cdb9] bg-[#f3fcf8]" : "border-[#ccded7] bg-[#f9fbf9] hover:border-[#47af98] hover:bg-[#f3fbf8]"
            }`}
          >
            <input ref={inputRef} type="file" accept=".pdf,application/pdf" className="hidden" onChange={(event) => chooseFile(event.target.files?.[0])} />
            <span className={`flex h-13 w-13 items-center justify-center rounded-2xl ${file ? "bg-[#c8f3e6] text-[#0f766e]" : "bg-[#e5f5ef] text-[#177c68]"}`}>
              {file ? <FiFileText size={24} /> : <FiUploadCloud size={25} />}
            </span>
            <p className="mt-4 font-display text-base font-bold text-[#193945]">{file ? file.name : "Drop your PDF here"}</p>
            <p className="mt-1 text-sm text-[#70847e]">{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB · Click to change` : "or browse from your computer"}</p>
            <p className="mt-4 text-xs font-medium text-[#8aa09a]">Text-based PDF · 5 MB maximum · Your file is not stored</p>
          </div>

          {error && <p role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={!file || loading}
            className="mt-5 flex w-full items-center justify-center gap-3 rounded-xl bg-[#102a43] px-5 py-3.5 text-sm font-bold text-white transition hover:-translate-y-0.5 hover:bg-[#163a5f] hover:shadow-lg disabled:cursor-not-allowed disabled:translate-y-0 disabled:bg-[#b6c2bf] disabled:shadow-none"
          >
            {loading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Reading your resume…</> : <><FiUploadCloud size={17} /> Analyse my resume</>}
          </button>
        </div>

        <aside className="border-t border-[#d7e6e0] bg-[#102a43] p-7 text-white lg:border-l lg:border-t-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#4ce0c1]">How it works</p>
          <ol className="mt-6 space-y-6">
            {["Extract readable text", "Check ATS-safe sections", "Measure evidence & keywords"].map((item, index) => (
              <li key={item} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 font-mono-num text-xs font-bold text-[#4ce0c1]">0{index + 1}</span>
                <span className="pt-1 text-sm leading-5 text-white/80">{item}</span>
              </li>
            ))}
          </ol>
          <p className="mt-8 border-t border-white/10 pt-5 text-xs leading-5 text-white/55">Scores are consistent and reproducible. Use the feedback to improve truthful evidence—not to add claims you cannot support.</p>
        </aside>
      </div>
    </section>
  );
}

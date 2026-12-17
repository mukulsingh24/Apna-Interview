"use client";

import { auth } from "@/app/firebase/firebase";
import { ResumeContext } from "./ResumeContext";
import { useContext, DragEvent, useRef, useState } from "react";
import {
  FiCheckCircle,
  FiFileText,
  FiShield,
  FiUploadCloud,
} from "react-icons/fi";
import { Analysis } from "@/types/analysis";

interface ResumeUploadProps {
  onAnalysisComplete?: (analysis: Analysis) => void;
}

export default function ResumeUpload({
  onAnalysisComplete,
}: ResumeUploadProps) {
  const { setResume } = useContext(ResumeContext);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const chooseFile = (candidate?: File) => {
    if (!candidate || loading) return;
    setFile(null);
    if (
      candidate.type !== "application/pdf" &&
      !candidate.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Choose a PDF resume so the text can be analysed reliably.");
      return;
    }
    if (candidate.size > 4 * 1024 * 1024) {
      setError(
        "This file is over the 4 MB limit. Export a smaller PDF and try again.",
      );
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
      if (!user)
        throw new Error("Please sign in again before analysing a resume.");

      const token = await user.getIdToken();
      const formData = new FormData();
      formData.append("resume", file);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/resume/upload`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        },
      );
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.error || data.message || "Resume analysis failed.",
        );

      const text = data.resumeText?.trim();
      if (!text || text.length < 50)
        throw new Error(
          "We couldn't read enough text. Choose a text-based PDF.",
        );
      if (text.length > 100000)
        throw new Error("Choose a shorter resume to enable matching.");
      setResume(text, data.analysis);
      onAnalysisComplete?.(data.analysis);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Resume analysis failed.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-[1.25rem] border border-[#e2e2f0] bg-white shadow-soft">
      <div className="grid lg:grid-cols-[1fr_280px]">
        <div className="p-5 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-[#e7efff] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.13em] text-[#214acf]">
                <FiShield size={13} /> PDF review
              </span>
              <h2 className="font-display mt-4 text-2xl font-bold tracking-tight text-[#191932]">
                Upload your resume
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-[#65647b]">
                Choose a text-based PDF up to 4 MB. We check its structure,
                skills and achievements on our server.
              </p>
            </div>
            {file && (
              <span className="inline-flex items-center gap-2 rounded-full border border-[#b9e6d8] bg-[#f2fcf8] px-3 py-1.5 text-xs font-semibold text-[#167760]">
                <FiCheckCircle size={14} /> Ready
              </span>
            )}
          </div>

          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`mt-7 flex min-h-55 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 text-center transition ${
              dragging
                ? "border-[#6754de] bg-[#e6faf3]"
                : file
                  ? "border-[#86cdb9] bg-[#f3fcf8]"
                  : "border-[#afc4ed] bg-[#fafaff] hover:border-primary hover:bg-primary-soft"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onClick={(event) => event.stopPropagation()}
              onChange={(event) => {
                chooseFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <span
              className={`flex h-13 w-13 items-center justify-center rounded-2xl ${file ? "bg-[#c8f3e6] text-[#214acf]" : "bg-primary-soft text-primary-dark"}`}
            >
              {file ? <FiFileText size={24} /> : <FiUploadCloud size={25} />}
            </span>
            <p className="mt-4 font-display text-base font-bold text-[#193945]">
              {file ? file.name : "Drop your PDF here"}
            </p>
            <p className="mt-1 text-sm text-ink-soft">
              {file
                ? `${(file.size / 1024 / 1024).toFixed(2)} MB · Click to change`
                : "or browse from your computer"}
            </p>
            <p className="mt-4 text-xs font-medium text-ink-soft">
              Text-based PDF · 4 MB maximum · Your file is not stored
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={!file || loading}
            className="action mt-5 w-full"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />{" "}
                Reading your resume…
              </>
            ) : (
              <>
                <FiUploadCloud size={17} /> Analyze my resume
              </>
            )}
          </button>
        </div>

        <aside className="border-t border-[#e2e2f0] bg-[#152952] p-7 text-white lg:border-l lg:border-t-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b5ebff]">
            How it works
          </p>
          <ol className="mt-6 space-y-6">
            {[
              "Extract readable text",
              "Check ATS-safe sections",
              "Measure evidence & keywords",
            ].map((item, index) => (
              <li key={item} className="flex gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 font-mono-num text-xs font-bold text-[#b5ebff]">
                  0{index + 1}
                </span>
                <span className="pt-1 text-sm leading-5 text-white/80">
                  {item}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-8 border-t border-white/10 pt-5 text-xs leading-5 text-white/75">
            Use examples from your own work to show what changed and how you
            measured the result.
          </p>
        </aside>
      </div>
    </section>
  );
}

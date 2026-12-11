"use client";

import { useState } from "react";
import ResumeUpload from "@/components/dashboard/ResumeUpload";
import JobMatch from "@/components/dashboard/JobMatch";
import { Analysis } from "@/types/analysis";

export default function JobMatchPage() {
  const [resumeText, setResumeText] = useState("");

  const handleAnalysisComplete = (analysis: Analysis) => {
    console.log("Resume analyzed:", analysis);
  };

  return (
    <main className="min-h-screen bg-[#f7f6f1] text-[#102a43]">
      <div className="mx-auto max-w-[1240px] px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <header className="mb-8 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#16816c]">Role match</p>
          <h1 className="font-display mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Read the gap before you apply.</h1>
          <p className="mt-3 text-sm leading-7 text-[#607570] sm:text-base">Upload your resume, paste the role, and get a clear local comparison of the skills and language that already align—and the evidence worth building next.</p>
        </header>

        <ResumeUpload
          onAnalysisComplete={handleAnalysisComplete}
          onResumeTextExtracted={setResumeText}
        />

        {resumeText && <JobMatch resumeText={resumeText} />}
      </div>
    </main>
  );
}

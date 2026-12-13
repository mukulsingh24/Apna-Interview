"use client";

import { useContext } from "react";
import ResumeUpload from "@/components/dashboard/ResumeUpload";
import JobMatch from "@/components/dashboard/JobMatch";
import { ResumeContext } from "@/components/dashboard/ResumeContext";

export default function JobMatchPage() {
  const { resume, setResume } = useContext(ResumeContext);
  return (
    <main className="min-h-screen bg-transparent text-[#191932]">
      <div className="mx-auto max-w-[1240px] px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <header className="banner mb-6">
          <p>Job Match</p>
          <h1>Compare your resume to a job</h1>
          <span>
            Upload your resume and paste a job description to see matching
            skills and gaps.
          </span>
        </header>

        {resume ? (
          <>
            <div className="panel flex flex-wrap items-center justify-between gap-3 p-5">
              <p className="font-semibold">
                Using your latest resume from this session
              </p>
              <button className="action" onClick={() => setResume("")}>
                Change resume
              </button>
            </div>
            <JobMatch resumeText={resume} />
          </>
        ) : (
          <ResumeUpload />
        )}
      </div>
    </main>
  );
}

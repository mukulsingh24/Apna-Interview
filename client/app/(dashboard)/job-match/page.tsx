"use client";
import { FiFileText } from "react-icons/fi";
import Link from "next/link";
import { useWorkspace } from "@/components/dashboard/ResumeContext";
import ResumeUpload from "@/components/dashboard/ResumeUpload";
import JobMatch from "@/components/dashboard/JobMatch";
export default function Resume() {
  const { resume, report, setResume } = useWorkspace();
  return (
    <main className="studio-content px-5 py-9">
      <header className="banner mb-6">
        <p>
          <FiFileText /> Resume &amp; fit
        </p>
        <h1>Strengthen your resume</h1>
        <span>
          Check the evidence on your PDF, test edits and compare it with a job
          description.
        </span>
      </header>
      {!resume ? (
        <ResumeUpload />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-4 text-sm">
            <strong>{report?.fileName || "Current resume"}</strong>
            <button className="filter-chip" onClick={() => setResume("")}>
              Replace PDF
            </button>
            <Link className="ml-auto font-bold text-primary-dark" href="/jobs">
              Find jobs →
            </Link>
          </div>
          <JobMatch key={report?.id} resumeText={resume} />
        </>
      )}
    </main>
  );
}

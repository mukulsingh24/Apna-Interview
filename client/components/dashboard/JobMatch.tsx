"use client";
import { useState, useEffect } from "react";
import type { Analysis } from "@/types/analysis";
import type { JobMatchAnalysis } from "@/types/jobMatchAnalysis";
import { api } from "./api";
import { useWorkspace } from "./ResumeContext";
import Report from "./Report";

export default function JobMatch({ resumeText }: { resumeText: string }) {
  const { description, setDescription, report } = useWorkspace();
  const [fit, compare] = useState(Boolean(description));
  const [draft, change] = useState(resumeText);
  const [preview, setPreview] = useState<{
    key: string;
    data?: Analysis | JobMatchAnalysis;
    error?: string;
  }>();
  const [saving, save] = useState(false);
  const [message, say] = useState("");
  const key = JSON.stringify([draft, fit, description]);
  const original = !fit && draft === resumeText && report;
  const ready = !fit || description.trim().length > 0;
  useEffect(() => {
    if (original || !ready) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api<{ analysis: Analysis | JobMatchAnalysis }>(
        fit ? "job-match/analyze" : "resume/preview",
        { preview: true, resumeText: draft, jobDescription: description },
        controller.signal,
      )
        .then(({ analysis }) => {
          if (!controller.signal.aborted) setPreview({ key, data: analysis });
        })
        .catch((e) => {
          if (!controller.signal.aborted) setPreview({ key, error: e.message });
        });
    }, 550);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft, description, fit, key, original, ready]);
  const data = original || (preview?.key === key && preview.data);
  async function record() {
    save(true);
    try {
      await api("job-match/analyze", {
        resumeText: draft,
        jobDescription: description,
      });
      say("Match saved in Activity.");
    } catch (e) {
      say(e instanceof Error ? e.message : "Couldn’t save.");
    } finally {
      save(false);
    }
  }
  return (
    <>
      <div className="mb-5 flex gap-2">
        {["Resume review", "Compare a job"].map((label, i) => (
          <button
            key={label}
            className="filter-chip"
            aria-pressed={fit === Boolean(i)}
            onClick={() => {
              compare(Boolean(i));
              say("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="grid min-w-0 gap-4 lg:sticky lg:top-24">
          {fit && (
            <section className="panel p-6">
              <label>
                Job description
                <textarea
                  rows={8}
                  disabled={saving}
                  value={description}
                  maxLength={40000}
                  className="draft"
                  placeholder="Paste the requirements, responsibilities and preferred skills…"
                  onChange={(e) => {
                    setDescription(e.target.value);
                    say("");
                  }}
                />
              </label>
              <button
                className="action mt-3"
                disabled={!data || saving}
                onClick={record}
              >
                {saving ? "Saving…" : "Save comparison"}
              </button>
              <p role="status" className="mt-2 text-sm">
                {message}
              </p>
            </section>
          )}
          <details className="panel p-6" open={!fit}>
            <summary className="font-bold">Test resume edits</summary>
            <p className="mt-2 text-sm leading-6 text-ink-soft">
              Scores update as you type. Drafts are temporary and leave your PDF
              and saved review unchanged.
            </p>
            <textarea
              aria-label="Resume draft"
              disabled={saving}
              className="draft"
              rows={fit ? 6 : 15}
              value={draft}
              maxLength={100000}
              onChange={(e) => {
                change(e.target.value);
                say("");
              }}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <button
                className="filter-chip"
                onClick={() => change(resumeText)}
              >
                Reset draft
              </button>
              {report && <b>Original score · {report.atsScore}/100</b>}
            </div>
          </details>
        </div>
        {data ? (
          <Report data={data} />
        ) : (
          <p className="panel p-8 text-sm" role="status">
            {!ready
              ? "Paste a job description to see your fit."
              : preview?.key === key
                ? preview.error
                : "Checking your changes…"}
          </p>
        )}
      </div>
    </>
  );
}

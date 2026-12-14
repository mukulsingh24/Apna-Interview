"use client";

import Link from "next/link";
import { useState } from "react";
import {
  FiArrowRight,
  FiArrowDown,
  FiArrowUpRight,
  FiBriefcase,
  FiFileText,
  FiTarget,
  FiMic,
  FiRefreshCw,
} from "react-icons/fi";
import Brand from "@/components/Brand";
import VoiceArt from "@/components/VoiceArt";

const examples = [
  [
    "Engineering",
    "A checkout request times out, but the payment goes through. How would you prevent a duplicate charge?",
    "What would you measure before rolling out a new caching strategy?",
  ],
  [
    "Design",
    "New users leave halfway through signup. How would you find the source of friction?",
    "Tell me about a design you changed after accessibility testing.",
  ],
  [
    "Marketing",
    "Ad clicks doubled while sales stayed flat. Where would you look first?",
    "How would you measure the impact of a campaign with a two-month sales cycle?",
  ],
];
const features = [
  {
    title: "Resume Check",
    icon: FiFileText,
    copy: "Upload a PDF to see your ATS score and find sections that need more detail.",
    href: "/resume-analysis",
  },
  {
    title: "Job Search",
    icon: FiBriefcase,
    copy: "Filter employer listings by role and location. See which openings fit your resume.",
    href: "/jobs",
  },
  {
    title: "Job Match",
    icon: FiTarget,
    copy: "Paste a job description to find required skills missing from your resume.",
    href: "/job-match",
  },
  {
    title: "Interview Prep",
    icon: FiMic,
    copy: "Practice aloud with follow-up questions based on your answers, then review your score.",
    href: "/interview",
  },
];
export default function Home() {
  const [role, setRole] = useState(0);
  const [question, setQuestion] = useState(1);
  return (
    <div className="landing">
      <header className="site-nav">
        <Brand />
        <nav className="hidden gap-8 text-sm font-semibold md:flex">
          <a href="#tools">Career tools</a>
          <a href="#preview">Sample questions</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="flex items-center gap-4 text-sm font-bold">
          <Link href="/login">Log in</Link>
          <Link href="/register" className="action max-sm:hidden!">
            Get started <FiArrowUpRight />
          </Link>
        </div>
      </header>
      <main>
        <section className="intro">
          <div>
            <p className="kicker">
              <span /> AI interview coaching
            </p>
            <h1>
              Walk into your
              <br />
              next interview
              <br />
              <em>ready.</em>
            </h1>
            <p className="max-w-md text-lg leading-8 text-slate-600">
              Find jobs that fit your resume, practice with a voice interviewer
              and get feedback before the real call.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <Link className="action" href="/register">
                Start preparing <FiArrowRight />
              </Link>
              <a
                className="inline-flex items-center gap-2 text-sm font-bold"
                href="#tools"
              >
                Explore tools <FiArrowDown aria-hidden />
              </a>
            </div>
          </div>
          <div className="sample" id="preview">
            <div className="flex items-center justify-between text-sm">
              <b className="flex items-center gap-2">
                <FiMic /> Orbit{" "}
                <span className="font-normal text-indigo-200">
                  AI interviewer
                </span>
              </b>
              <span>Preview</span>
            </div>
            <VoiceArt />
            <div className="flex flex-wrap justify-center gap-1.5">
              {examples.map(([label], i) => (
                <button
                  key={label}
                  aria-pressed={i === role}
                  onClick={() => {
                    setRole(i);
                    setQuestion(1);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="prompt" key={role + "-" + question}>
              {examples[role][question]}
            </p>
            <button
              className="mx-auto flex items-center gap-2 text-sm font-bold text-lime-200"
              onClick={() => setQuestion(3 - question)}
            >
              <FiRefreshCw /> Another question
            </button>
          </div>
        </section>
        <section id="tools" className="py-14">
          <h2>What would you like to do?</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ title, copy, icon: Icon, href }) => (
              <Link key={title} className="panel group p-6" href={href}>
                <div className="flex items-center justify-between">
                  <span className="tool-icon">
                    <Icon />
                  </span>
                  <FiArrowUpRight className="text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
                <h3 className="mt-8 mb-2 text-xl font-bold">{title}</h3>
                <p className="text-sm leading-6 text-slate-600">{copy}</p>
              </Link>
            ))}
          </div>
        </section>
        <section id="faq" className="grid gap-8 py-16 md:grid-cols-[1fr_2fr]">
          <h2>Common questions</h2>
          <div>
            {[
              [
                "Do I need a camera?",
                "You can turn video off. Use a microphone for spoken answers or choose Type instead.",
              ],
              [
                "How is my resume checked?",
                "The server checks contact details, sections, recognized skills, evidence of impact and readability. No language model is needed for the ATS score.",
              ],
              [
                "Where do I apply?",
                "Choose Apply on a listing to open the employer’s job board. After submitting, select Mark as applied in your history.",
              ],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="site-nav border-t border-border">
        <Brand />
        <Link
          className="inline-flex items-center gap-2 font-semibold"
          href="/login"
        >
          Log in <FiArrowRight aria-hidden />
        </Link>
      </footer>
    </div>
  );
}

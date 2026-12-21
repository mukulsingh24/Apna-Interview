import { useState } from "react";
import {
  FiArrowRight,
  FiBriefcase,
  FiCheckCircle,
  FiClock,
  FiCpu,
  FiEdit3,
  FiLayers,
  FiPlay,
  FiVideo,
} from "react-icons/fi";
import { useWorkspace } from "@/components/dashboard/ResumeContext";
import Camera from "./Camera";

const templates = {
  Roles: [
    ["Frontend Developer", "React, accessibility, page speed"],
    ["Data Analyst", "SQL, dashboards, business metrics"],
    ["Product Designer", "Research, prototypes, usability"],
    ["Backend Developer", "APIs, databases, reliability"],
    ["Digital Marketer", "SEO, paid ads, conversions"],
    ["HR Intern", "Hiring, onboarding, teamwork"],
  ],
  Companies: [
    [
      "Accenture",
      "Associate Software Engineer",
      "Programming, projects, teamwork",
    ],
    [
      "Amazon",
      "Customer Service Associate",
      "Customer empathy, escalation, policy",
    ],
    ["Deloitte", "Automation Tester", "Selenium, test strategy, debugging"],
    ["TCS", "Salesforce Developer", "Apex, integrations, performance"],
    ["EY", "Tax Analyst", "GST, compliance, tax planning"],
    ["Cognizant", "HR Associate", "Retention, onboarding, people analytics"],
  ],
  Skills: [
    ["React", "Hooks, rendering, state management"],
    ["SQL", "Joins, aggregation, query plans"],
    ["Python", "Data structures, testing, debugging"],
    ["Excel", "Lookups, pivot tables, reporting"],
    ["Figma", "Auto layout, components, prototypes"],
    ["Communication", "Presentations, conflict, clarity"],
  ],
} as const;
const groups = ["Roles", "Companies", "Skills"] as const;
const inputs = ["Voice", "Type"] as const;
export type Settings = {
  targetRole: string;
  difficulty: string;
  interviewType: string;
  length: "quick" | "full";
  context: {
    company: string;
    focus: string;
    jobDescription: string;
    resume: string;
  };
  input: (typeof inputs)[number];
  manual: boolean;
  startMuted?: boolean;
  video: boolean;
  record: boolean;
};

export default function Setup({
  initial,
  busy,
  error,
  start,
}: {
  initial?: Settings;
  busy: boolean;
  error: string;
  start: (value: Settings) => void;
}) {
  const { profile, description, resume } = useWorkspace();
  const [group, setGroup] = useState<(typeof groups)[number]>("Roles");
  const [showAll, setAll] = useState(false);
  const [settings, set] = useState<Settings>(
    initial ?? {
      targetRole: profile.targetRole,
      difficulty: ["Student", "Fresher"].includes(profile.experienceLevel)
        ? "Easy"
        : "Medium",
      interviewType: "Mixed",
      length: "full",
      context: { company: "", focus: "", jobDescription: "", resume: "" },
      input: "Voice",
      manual: false,
      video: false,
      record: false,
    },
  );
  const {
    targetRole,
    difficulty,
    interviewType,
    length,
    context,
    input,
    manual,
    video,
    record,
  } = settings;
  const update = (patch: Partial<Settings>) =>
    set((prev) => ({ ...prev, ...patch }));
  const personalize = (patch: Partial<Settings["context"]>) =>
    update({ context: { ...context, ...patch } });
  const Icon =
    group === "Companies" ? FiBriefcase : group === "Roles" ? FiLayers : FiCpu;
  return (
    <main className="studio-content px-4 py-7 sm:px-7">
      <header className="banner">
        <p>
          <FiVideo /> Practice
        </p>
        <h1>AI mock interviews</h1>
        <span>
          Practise with follow-up questions, then compare your answers with
          examples and get feedback on clarity and knowledge.
        </span>
      </header>
      <fieldset
        disabled={busy}
        className="mt-6 grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]"
      >
        <section className="panel p-5 sm:p-7">
          <h2 className="text-xl font-bold">
            What would you like to practise?
          </h2>
          <div className="my-4 flex flex-wrap gap-2">
            {groups.map((name) => (
              <button
                key={name}
                className="filter-chip"
                aria-pressed={group === name}
                onClick={() => {
                  setGroup(name);
                  setAll(false);
                }}
              >
                {name}
              </button>
            ))}
            <button
              className="ml-auto text-sm font-semibold text-primary-dark"
              onClick={() => setAll(!showAll)}
            >
              {showAll ? "Show fewer" : "View all"}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {templates[group]
              .slice(0, showAll ? 6 : 3)
              .map(([name, detail, topics]) => {
                const role = topics ? detail : name;
                const focus = topics || detail;
                const company = topics ? name : "";
                const selected =
                  context.company === company &&
                  targetRole === role &&
                  context.focus === focus;
                return (
                  <button
                    className="mode"
                    key={name}
                    aria-pressed={selected}
                    onClick={() =>
                      update({
                        targetRole: role,
                        context: { ...context, company, focus },
                        interviewType:
                          group === "Skills" && name !== "Communication"
                            ? "Technical"
                            : "Mixed",
                      })
                    }
                  >
                    <div className="flex w-full items-center justify-between text-primary-dark">
                      <Icon />
                      {selected ? <FiCheckCircle /> : <FiArrowRight />}
                    </div>
                    <b>{name}</b>
                    {topics && <strong className="text-sm">{role}</strong>}
                    <span>{focus}</span>
                  </button>
                );
              })}
          </div>
          {group === "Companies" && (
            <p className="mt-3 text-xs text-ink-soft">
              Independent practice scenarios. Companies do not provide or
              receive these questions.
            </p>
          )}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label>
              Role or skill
              <input
                value={targetRole}
                maxLength={120}
                placeholder="Enter a role or skill"
                onChange={(e) => update({ targetRole: e.target.value })}
              />
            </label>
            <label>
              Company (optional)
              <input
                value={context.company}
                maxLength={80}
                placeholder="Any company"
                onChange={(e) => personalize({ company: e.target.value })}
              />
            </label>
            <label className="sm:col-span-2">
              Topics to focus on (optional)
              <input
                maxLength={160}
                value={context.focus}
                placeholder={
                  profile.skills.slice(0, 3).join(", ") ||
                  "Projects, problem solving, team decisions"
                }
                onChange={(e) => personalize({ focus: e.target.value })}
              />
            </label>
            <label>
              Interview style
              <select
                value={interviewType}
                onChange={(e) => update({ interviewType: e.target.value })}
              >
                {["Mixed", "Technical", "Behavioral"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Starting difficulty
              <select
                value={difficulty}
                onChange={(e) => update({ difficulty: e.target.value })}
              >
                {["Easy", "Medium", "Hard"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <details className="mt-6 border-t border-border pt-5">
            <summary className="cursor-pointer text-sm font-bold text-primary-dark">
              Personalise with a job description or résumé{" "}
              {Boolean(context.resume || context.jobDescription) && " · Added"}
            </summary>
            <p className="mt-3 text-sm text-ink-soft">
              Include relevant experience and requirements only. Remove contact
              details and confidential information.
            </p>
            {(["jobDescription", "resume"] as const).map((key) => {
              const source = key === "resume" ? resume : description;
              return (
                <div key={key} className="mt-4">
                  <label>
                    {key === "resume" ? "Résumé highlights" : "Job description"}
                    <textarea
                      className="draft"
                      rows={4}
                      maxLength={4000}
                      value={context[key]}
                      onChange={(e) => personalize({ [key]: e.target.value })}
                    />
                  </label>
                  <div className="mt-1 flex justify-between text-xs text-ink-soft">
                    <span>{context[key].length} / 4000</span>
                    {source && (
                      <button
                        className="font-semibold text-primary-dark"
                        onClick={() =>
                          personalize({ [key]: source.slice(0, 4000) })
                        }
                      >
                        Use{" "}
                        {key === "resume"
                          ? "workspace résumé"
                          : "Job Match description"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </details>
        </section>
        <aside className="min-w-0 overflow-hidden rounded-3xl border border-border bg-white">
          <div className="bg-[#102450] p-6 text-white">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-blue-200">
              <FiClock />
              Your session
            </div>
            <h2 className="text-xl font-bold">
              {targetRole.trim() || "Custom interview"}
              {context.company.trim() && " · " + context.company}
            </h2>
            <p className="mt-2 text-sm text-blue-100">
              {length === "quick" ? "5 questions" : "10 questions"} ·{" "}
              {interviewType} · {difficulty}
            </p>
          </div>
          <div className="grid gap-5 p-6 text-sm">
            <div>
              <h3 className="mb-2 font-bold">Session length</h3>
              <div className="flex gap-2">
                {(["quick", "full"] as const).map((x) => (
                  <button
                    key={x}
                    className="filter-chip flex-1"
                    aria-pressed={length === x}
                    onClick={() => update({ length: x })}
                  >
                    {x === "quick" ? "Quick · 5" : "Full · 10"}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-2 font-bold">Answer by</h3>
              <div className="flex gap-2">
                {inputs.map((x) => (
                  <button
                    key={x}
                    className="filter-chip flex flex-1 items-center justify-center gap-2"
                    aria-pressed={input === x}
                    onClick={() =>
                      update({ input: x, record: x === "Voice" && record })
                    }
                  >
                    {x === "Voice" ? <FiPlay /> : <FiEdit3 />}
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-3">
              {input === "Voice" && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={manual}
                    onChange={(e) => update({ manual: e.target.checked })}
                  />
                  Review before sending
                </label>
              )}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={video}
                  onChange={(e) => {
                    update({ video: e.target.checked, record: false });
                  }}
                />
                Preview and use camera
              </label>
              {video && (
                <div className="relative grid aspect-video place-items-center overflow-hidden rounded-xl bg-slate-900 text-white">
                  <Camera />
                </div>
              )}
              {input === "Voice" && video && (
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={record}
                    onChange={(e) => update({ record: e.target.checked })}
                  />
                  Record my camera and voice
                </label>
              )}
              {record && (
                <p className="text-xs leading-5 text-ink-soft">
                  Recording starts in the interview. Clips stay in this tab for
                  review and download. Each clip ends at 100 MB or when you turn
                  the camera off.
                </p>
              )}
            </div>
            <div>
              {error && (
                <p role="alert" className="mb-3 text-red-700">
                  {error}
                </p>
              )}
              <button
                className="action w-full justify-center"
                disabled={busy}
                onClick={() => start(settings)}
              >
                <FiPlay />
                {busy ? "Preparing interview…" : "Start interview"}
              </button>
              <p className="mt-3 text-xs leading-5 text-ink-soft">
                {input === "Voice" &&
                  (manual
                    ? "Select Send after speaking. "
                    : "A pause or mute sends your answer. ")}
                Say or type “pass” to skip a question. Your transcript is saved.
                Answers and details you add may be sent to the AI interviewer.
                {input === "Voice" &&
                  " Your browser may process dictation online."}
              </p>
            </div>
          </div>
        </aside>
      </fieldset>
    </main>
  );
}

import type { Analysis } from "@/types/analysis";
import type { JobMatchAnalysis } from "@/types/jobMatchAnalysis";

export function Gauge({ score, label }: { score: number; label: string }) {
  return (
    <div
      className="score-ring"
      style={{
        background: "conic-gradient(#315cfa " + score + "%, #e6ecf7 0)",
      }}
    >
      <div>
        <strong>
          {score}
          <small>/100</small>
        </strong>
        <span>{label}</span>
      </div>
    </div>
  );
}
export default function Report({
  data,
}: {
  data: Analysis | JobMatchAnalysis;
}) {
  const fit = "matchedSkills" in data;
  const missing = fit
    ? [...data.missingSkills, ...data.missingKeywords]
    : data.missingSections;
  return (
    <section className="panel report p-5 sm:p-7">
      <div className="flex flex-wrap items-center gap-6">
        <Gauge score={data.atsScore} label={fit ? "Job fit" : "Resume"} />
        <div className="min-w-48 flex-1">
          <h2 className="text-xl font-bold">
            {fit ? "Job description match" : "ATS readiness"}
          </h2>
          <p className="my-2 text-sm leading-6">
            {fit
              ? "Coverage of detected skills and role terms. Check the listing for mandatory qualifications and years of experience."
              : data.summary}
          </p>
          <p className="text-xs text-ink-soft">
            {data.factors
              ? "Points add up to 100, rounded to the nearest whole number. "
              : "Earlier review. "}
            This is a text-based estimate. Employers use different screening
            rules.
          </p>
        </div>
      </div>
      {data.factors?.map((f) => (
        <details className="factor" key={f.label} open={f.points < f.max}>
          <summary>
            <span className="flex items-center justify-between gap-2">
              {f.label}
              <span>
                {f.points} / {f.max}
              </span>
            </span>
            <span className="meter">
              <i style={{ width: (f.points / f.max) * 100 + "%" }} />
            </span>
            <span className="block text-xs font-normal text-ink-soft">
              {f.evidence}
            </span>
          </summary>
          <p className="mt-3 text-sm leading-6">
            {f.points === f.max ? "Full points for this check." : f.improve}
          </p>
        </details>
      ))}
      <div className="mt-5 border-t border-border pt-4 text-sm">
        <b>{fit ? "Missing skills and terms" : "Missing sections"}</b>
        <div className="mt-2 flex flex-wrap gap-2">
          {missing.length
            ? missing.map((x) => (
                <span
                  key={x}
                  className="rounded-lg bg-amber-50 px-3 py-1.5 text-amber-900"
                >
                  {x}
                </span>
              ))
            : "None detected"}
        </div>
      </div>
      {!fit && !!data.examples?.length && (
        <div className="mt-5 rounded-xl bg-primary-soft p-4 text-sm leading-6">
          <b>Try rewriting these lines</b>
          {data.examples.map((line, i) => (
            <p key={i} className="my-2">
              “{line}”
            </p>
          ))}
          <p>
            What changed because of your work? Add a verified outcome or scale,
            for example “for [number] students” or “cut processing time by
            [percentage]”.
          </p>
        </div>
      )}
      {!data.factors && (
        <ul className="mt-4 list-disc space-y-2 pl-4 text-sm">
          {[...data.strengths, ...data.suggestions].map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

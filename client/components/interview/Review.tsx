import { Gauge } from "@/components/dashboard/Report";

export type InterviewResult = {
  overallScore: number;
  knowledgeScore?: number;
  communicationScore?: number;
  summary: string;
  hosted?: boolean;
  strengths: string[];
  weaknesses: string[];
  recommendedTopics: string[];
  questionFeedback: {
    questionId: number;
    score: number;
    feedback: string;
    parts?: number[];
    guidance?: string;
    communication?: number;
    tip?: string;
  }[];
};
export type ResponsePair = {
  questionId: number;
  question: string;
  answer: string;
  source?: { label: string; url: string };
};
export default function Review({
  result,
  answers,
}: {
  result: InterviewResult;
  answers: ResponsePair[];
}) {
  const hosted = result.hosted;
  const labels = [
    hosted ? "Accuracy & relevance" : "Topic overlap",
    "Reasoning",
    "Evidence",
  ];
  const priorities = [...(result.questionFeedback ?? [])]
    .sort((a, b) => a.score - b.score)
    .slice(0, 2);
  return (
    <section className="grid min-w-0 gap-4" translate="no">
      <div className="panel flex flex-wrap items-center gap-6 p-6">
        <Gauge score={result.overallScore} label="Overall" />
        <div className="min-w-48 flex-1">
          <h2 className="text-xl font-bold">
            {hosted === false
              ? "Local practice estimate"
              : "Interview feedback"}
          </h2>
          <p className="my-3 text-sm leading-6">{result.summary}</p>
          {hosted !== undefined && (
            <p className="text-sm text-ink-soft">
              Your overall score averages the answer scores. Each earns up to 5
              points for {labels[0].toLowerCase()}, 3 for reasoning and 2 for
              evidence. Communication is scored separately.
            </p>
          )}
        </div>
      </div>
      {result.knowledgeScore !== undefined &&
        result.communicationScore !== undefined && (
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                name: hosted ? "Conceptual knowledge" : "Topic overlap",
                score: result.knowledgeScore,
                desc: hosted
                  ? "Accuracy and relevance, including ownership for behavioural questions."
                  : "An estimate based on terms shared with the question.",
              },
              {
                name: "Communication",
                score: result.communicationScore,
                desc: hosted
                  ? "Clarity and structure of your transcript. Audio and video are never graded."
                  : "An estimate based on actions, reasons and examples in the transcript.",
              },
            ].map(({ name, score, desc }) => (
              <div className="panel p-6" key={name}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-bold">{name}</h3>
                  <strong className="text-primary-dark">{score}/100</strong>
                </div>
                <div className="meter">
                  <i style={{ width: score + "%" }} />
                </div>
                <p className="text-sm leading-6 text-ink-soft">{desc}</p>
              </div>
            ))}
          </div>
        )}
      {priorities.length > 0 && (
        <section className="panel p-6">
          <h2 className="mb-3 text-lg font-bold">Practise next</h2>
          {priorities.map((f) => (
            <a
              className="mb-2 block text-sm leading-6 hover:underline"
              key={f.questionId}
              href={"#answer-" + f.questionId}
            >
              <b className="text-primary-dark">Q{f.questionId} · </b>
              {f.feedback}
            </a>
          ))}
        </section>
      )}
      <div className="panel p-5 sm:p-7">
        <h2 className="text-xl font-bold">Answer breakdown</h2>
        <div className="answer-bars">
          {result.questionFeedback?.map((f) => (
            <a
              key={f.questionId}
              href={"#answer-" + f.questionId}
              aria-label={
                "Answer " +
                f.questionId +
                " scored " +
                f.score * 10 +
                " percent"
              }
            >
              <span>{f.score * 10}%</span>
              <i
                style={{
                  height: 3 + f.score * 7,
                  background: f.score >= 7 ? "#147e6c" : "#315cfa",
                }}
              />
              <b>Q{f.questionId}</b>
            </a>
          ))}
        </div>
        {answers.map((a) => {
          const f = result.questionFeedback?.find(
            (entry) => entry.questionId === a.questionId,
          );
          return (
            <article
              id={"answer-" + a.questionId}
              key={a.questionId}
              className="scroll-mt-24 border-t border-border py-6"
            >
              <div className="flex justify-between gap-5">
                <h3 className="font-bold">
                  {a.questionId}. {a.question}
                </h3>
                {f && (
                  <strong className="text-primary-dark">{f.score * 10}%</strong>
                )}
              </div>
              {a.source && (
                <a
                  className="mt-2 inline-block text-sm text-primary-dark underline"
                  target="_blank"
                  rel="noreferrer"
                  href={a.source.url}
                >
                  Adapted from {a.source.label}
                </a>
              )}
              <p className="my-4 rounded-xl bg-slate-50 p-4 text-sm leading-6 whitespace-pre-wrap">
                <b className="mb-1 block">Your answer</b>
                {a.answer}
              </p>
              {f && (
                <>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {f.parts?.map((n, j) => (
                      <span key={j} className="job-tag">
                        {labels[j]} · {n}/{[5, 3, 2][j]}
                      </span>
                    ))}
                    {f.communication !== undefined && (
                      <span className="job-tag">
                        Communication · {f.communication}/5
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-6">{f.feedback}</p>
                  {f.tip && (
                    <p className="mt-2 text-sm leading-6">
                      <b>Communication tip</b> · {f.tip}
                    </p>
                  )}
                  {f.guidance && (
                    <div className="mt-3 rounded-xl bg-primary-soft p-4 text-sm leading-6">
                      <b className="mb-1 block">
                        {hosted ? "Suggested response" : "How to approach it"}
                      </b>
                      {f.guidance}
                    </div>
                  )}
                </>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

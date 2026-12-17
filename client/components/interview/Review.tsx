import { Gauge } from "@/components/dashboard/Report";

export type InterviewResult = {
  overallScore: number;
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
  }[];
};
export type ResponsePair = {
  questionId: number;
  question: string;
  answer: string;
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
  return (
    <section className="grid min-w-0 gap-4">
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
              Your score averages the percentages below. Each answer earns up to
              5 points for {labels[0].toLowerCase()}, 3 for reasoning and 2 for
              evidence.
            </p>
          )}
        </div>
      </div>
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
        {answers.map((a, i) => {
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
                  {i + 1}. {a.question}
                </h3>
                {f && (
                  <strong className="text-primary-dark">{f.score * 10}%</strong>
                )}
              </div>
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
                  </div>
                  <p className="text-sm leading-6">{f.feedback}</p>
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

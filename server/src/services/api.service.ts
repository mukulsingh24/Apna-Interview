import dotenv from "dotenv";
import { Groq } from "groq-sdk";

dotenv.config();

const getGroq = () => {
  const apiKey = process.env.GROQ_API_KEY ?? process.env.API_KEY;

  if (!apiKey) {
    throw new Error("Career coach and interview AI need GROQ_API_KEY to be configured on the server.");
  }

  return new Groq({ apiKey });
};

const model = process.env.GROQ_MODEL ?? "openai/gpt-oss-20b";

const hasGroq = () => Boolean(process.env.GROQ_API_KEY ?? process.env.API_KEY);
const geminiModel = process.env.GEMINI_MODEL ?? "gemini-flash-lite-latest";
const hasGemini = () => Boolean(process.env.GEMINI_API_KEY);

type GeminiMessage = {
  role: "user" | "model";
  parts: Array<{ text: string }>;
};

const generateGeminiContent = async ({
  systemInstruction,
  contents,
  temperature,
  maxOutputTokens,
  responseMimeType,
}: {
  systemInstruction: string;
  contents: GeminiMessage[];
  temperature: number;
  maxOutputTokens: number;
  responseMimeType?: "application/json";
}) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured.");

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature,
          maxOutputTokens,
          ...(responseMimeType ? { responseMimeType } : {}),
        },
      }),
    },
  );

  if (!response.ok) throw new Error(`Gemini returned HTTP ${response.status}.`);

  const payload = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
  if (!text) throw new Error("Gemini returned an empty response.");
  return text;
};

type InterviewAnswer = {
  questionId: number;
  question: string;
  answer: string;
};

const technicalQuestionStarters = [
  "Walk me through a project where you used the core skills for",
  "How would you debug a production issue affecting users of a",
  "Describe the trade-offs you would consider when designing a scalable",
  "What would you test before releasing a new feature for a",
  "Explain a technical decision you made and how you measured the result for a",
  "How would you improve the performance, reliability, or maintainability of a",
  "What would your first 30 days of technical learning look like for a",
  "How do you turn an ambiguous product request into an implementation plan as a",
  "Describe a time you had to learn a tool or concept quickly for a",
  "What signals would tell you that a solution you built as a is successful?",
];

const behavioralQuestionStarters = [
  "Tell me about a time you worked through an unexpected challenge as a",
  "Describe a disagreement with a teammate and how you reached a useful outcome as a",
  "Tell me about feedback you received and how it changed your work as a",
  "Describe a time you had competing priorities. How did you decide what to do first as a",
  "Tell me about a project that did not go to plan and what you learned as a",
  "Describe how you explain a complex decision to a non-technical stakeholder as a",
  "Tell me about a time you took ownership before being asked as a",
  "Describe a collaboration that made your work better as a",
  "How do you keep quality high while working under a deadline as a",
  "What does thoughtful communication look like to you as a",
];

function localQuestions(targetRole: string, difficulty: string, interviewType: string, totalQuestions: number) {
  const source = interviewType === "Behavioral"
    ? behavioralQuestionStarters
    : interviewType === "Technical"
      ? technicalQuestionStarters
      : technicalQuestionStarters.flatMap((question, index) => [question, behavioralQuestionStarters[index]]);
  const detail = difficulty === "Hard"
    ? " Include edge cases, trade-offs, and how you would validate the outcome."
    : difficulty === "Easy"
      ? " Keep your answer concrete and use one clear example."
      : " Structure your answer clearly and explain your reasoning.";

  return {
    questions: Array.from({ length: totalQuestions }, (_, index) => ({
      id: index + 1,
      question: `${source[index % source.length]} ${targetRole}?${detail}`,
    })),
  };
}

function localEvaluation(targetRole: string, answers: InterviewAnswer[]) {
  const questionFeedback = answers.map((entry) => {
    const words = entry.answer.trim().split(/\s+/).filter(Boolean).length;
    const hasStructure = /\b(situation|task|action|result|context|challenge|outcome)\b/i.test(entry.answer);
    const hasEvidence = /\b\d+(?:\.\d+)?(?:%|x|\s+(?:users|days|weeks|months|ms|hours))\b/i.test(entry.answer);
    const score = Math.max(1, Math.min(10, Math.round(2 + Math.min(words, 180) / 30 + (hasStructure ? 1.5 : 0) + (hasEvidence ? 1 : 0))));
    const guidance = words < 45
      ? "Add more context: explain the problem, your specific contribution, and the outcome."
      : hasStructure
        ? "The answer has a helpful structure. Tighten the key decision and close with the measurable outcome."
        : "Use a simple situation-action-result structure so the interviewer can follow your contribution.";
    return { questionId: entry.questionId, score, feedback: guidance };
  });
  const overallScore = Math.round((questionFeedback.reduce((sum, item) => sum + item.score, 0) / Math.max(questionFeedback.length, 1)) * 10);
  const structuredCount = answers.filter((entry) => /\b(situation|task|action|result|context|challenge|outcome)\b/i.test(entry.answer)).length;
  const metricCount = answers.filter((entry) => /\b\d+(?:\.\d+)?(?:%|x|\s+(?:users|days|weeks|months|ms|hours))\b/i.test(entry.answer)).length;

  return {
    overallScore,
    summary: `This local practice score reflects answer depth, structure, and evidence for a ${targetRole} interview. Use it as a repeatable practice baseline, not as a hiring prediction.`,
    strengths: [
      ...(structuredCount ? ["You used a clear answer structure in part of the interview."] : []),
      ...(metricCount ? ["You included concrete evidence or measurable outcomes in your answers."] : []),
      ...(answers.some((entry) => entry.answer.trim().split(/\s+/).length >= 80) ? ["You gave enough detail for an interviewer to understand your thinking."] : []),
    ].slice(0, 3),
    weaknesses: [
      ...(structuredCount < Math.ceil(answers.length / 2) ? ["Several answers would be stronger with a situation-action-result structure."] : []),
      ...(metricCount < Math.ceil(answers.length / 2) ? ["Add truthful outcomes, scale, or constraints to make your impact more memorable."] : []),
      ...(answers.some((entry) => entry.answer.trim().split(/\s+/).length < 45) ? ["Some responses need more context and a clearer explanation of your individual contribution."] : []),
    ].slice(0, 3),
    recommendedTopics: ["STAR answer structure", "Communicating technical trade-offs", "Measuring impact", `Core ${targetRole} fundamentals`],
    questionFeedback,
  };
}


export const GenerateInterviewQuestions = async (
  targetRole: string,
  difficulty: string,
  interviewType: string,
  totalQuestions: number,
) => {
  if (!hasGroq()) {
    if (!hasGemini()) return localQuestions(targetRole, difficulty, interviewType, totalQuestions);

    try {
      const content = await generateGeminiContent({
        systemInstruction: `You are an expert technical interviewer. Generate exactly ${totalQuestions} original interview questions for the requested role, difficulty, and type. Do not give answers or hints. Return only JSON matching {"questions":[{"id":number,"question":string}]}.`,
        contents: [{
          role: "user",
          parts: [{ text: `Target Role: ${targetRole}\nDifficulty: ${difficulty}\nInterview Type: ${interviewType}\nNumber of Questions: ${totalQuestions}` }],
        }],
        temperature: 0.4,
        maxOutputTokens: 1800,
        responseMimeType: "application/json",
      });
      const parsed = JSON.parse(content);
      if (!Array.isArray(parsed.questions) || parsed.questions.length !== totalQuestions) {
        throw new Error("Gemini returned an invalid question set.");
      }
      return parsed;
    } catch (error) {
      console.warn("Gemini question generation unavailable; using local practice questions.", error);
      return localQuestions(targetRole, difficulty, interviewType, totalQuestions);
    }
  }

  try {
    const completion = await getGroq().chat.completions.create({
    model,
    messages: [
      {
        role: "system",
        content: `
You are an expert technical interviewer.

Generate interview questions for a candidate based on the provided role,
difficulty level, and interview type.

Rules:

- Generate exactly the requested number of questions.
- Questions must be relevant to the target role.
- Adjust question complexity according to the difficulty level.
- Avoid duplicate or overly similar questions.
- For Technical interviews, focus on technical concepts, practical scenarios,
  debugging, architecture, and problem-solving.
- For Behavioral interviews, focus on teamwork, communication, challenges,
  decision-making, and professional situations.
- For Mixed interviews, include both technical and behavioral questions.
- Do not provide answers or hints.

Return ONLY valid JSON.

JSON schema:

{
  "questions": [
    {
      "id": number,
      "question": string
    }
  ]
}

Do not include markdown.
Do not include any explanation outside the JSON.
`,
      },
      {
        role: "user",
        content: `
Target Role: ${targetRole}
Difficulty: ${difficulty}
Interview Type: ${interviewType}
Number of Questions: ${totalQuestions}
`,
      },
    ],
    temperature: 0.4,
    response_format: {
      type: "json_object",
    },
  });

    const content = completion.choices[0]?.message?.content;

    if (!content) throw new Error("AI returned an empty response.");

    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed.questions) || parsed.questions.length !== totalQuestions) {
      throw new Error("AI returned an invalid question set.");
    }
    return parsed;
  } catch (error) {
    console.warn("Interview question model unavailable; using local practice questions.", error);
    return localQuestions(targetRole, difficulty, interviewType, totalQuestions);
  }
};

export const EvaluateInterview = async (
  targetRole: string,
  difficulty: string,
  interviewType: string,
  answers: InterviewAnswer[],
) => {
  if (!hasGroq()) {
    if (!hasGemini()) return localEvaluation(targetRole, answers);

    try {
      const content = await generateGeminiContent({
        systemInstruction: `You are an expert interview evaluator. Assess each answer for accuracy, relevance, depth, clarity, and evidence. Be candid and practical. Return only JSON matching {"overallScore":number,"summary":string,"strengths":string[],"weaknesses":string[],"recommendedTopics":string[],"questionFeedback":[{"questionId":number,"score":number,"feedback":string}]}. Scores must be honest: overallScore is 0-100 and individual scores are 0-10.`,
        contents: [{
          role: "user",
          parts: [{ text: `Target Role: ${targetRole}\nDifficulty: ${difficulty}\nInterview Type: ${interviewType}\nInterview Answers:\n${JSON.stringify(answers)}` }],
        }],
        temperature: 0.2,
        maxOutputTokens: 2400,
        responseMimeType: "application/json",
      });
      return JSON.parse(content);
    } catch (error) {
      console.warn("Gemini interview evaluation unavailable; using local practice evaluation.", error);
      return localEvaluation(targetRole, answers);
    }
  }

  try {
    const completion = await getGroq().chat.completions.create({
    model,
    messages: [
      {
        role: "system",
        content: `
You are an expert technical interviewer and interview evaluator.

Evaluate a candidate's mock interview performance.

Evaluate each answer based on:
- Technical accuracy
- Relevance to the question
- Depth of understanding
- Clarity of explanation
- Practical knowledge

For behavioral questions, evaluate:
- Communication
- Relevance
- Structure of the response
- Problem-solving approach
- Professional maturity

SCORING RULES:

- The overallScore must be an integer between 0 and 100.
- Do not inflate scores.
- Strong and accurate answers should score highly.
- Partially correct answers should receive moderate scores.
- Incorrect, vague, or irrelevant answers should reduce the score.
- Empty or extremely weak answers should receive very low scores.

For each answer:
- Give a score from 0 to 10.
- Give concise but useful feedback.
- Explain what was done well.
- Explain what could be improved.

For strengths:
- Identify patterns in what the candidate did well.

For weaknesses:
- Identify recurring weaknesses across the interview.

For recommendedTopics:
- Suggest specific concepts or topics the candidate should study.

Return ONLY valid JSON.

JSON schema:

{
  "overallScore": number,
  "summary": string,
  "strengths": string[],
  "weaknesses": string[],
  "recommendedTopics": string[],
  "questionFeedback": [
    {
      "questionId": number,
      "score": number,
      "feedback": string
    }
  ]
}

Do not include markdown.
Do not include explanations outside the JSON.
`,
      },
      {
        role: "user",
        content: `
Target Role: ${targetRole}
Difficulty: ${difficulty}
Interview Type: ${interviewType}

Interview Answers:

${JSON.stringify(answers, null, 2)}
`,
      },
    ],
    temperature: 0.2,
    response_format: {
      type: "json_object",
    },
  });

    const content = completion.choices[0]?.message?.content;

    if (!content) throw new Error("AI returned an empty response.");

    return JSON.parse(content);
  } catch (error) {
    console.warn("Interview evaluation model unavailable; using local practice evaluation.", error);
    return localEvaluation(targetRole, answers);
  }
};

export type CareerCoachMessage = {
  role: "user" | "assistant";
  content: string;
};

type CareerContext = {
  profile: {
    targetRole: string | null;
    experienceLevel: string | null;
    education: string | null;
    skills: string[];
  } | null;
  resume: { score: number; summary: string; suggestions: unknown } | null;
  jobMatch: { score: number; missingSkills: unknown; suggestions: unknown } | null;
  interview: { score: number | null; feedback: unknown } | null;
};

export const generateCareerCoachReply = async (
  messages: CareerCoachMessage[],
  context: CareerContext,
) => {
  if (hasGemini() && !hasGroq()) {
    try {
      return await generateGeminiContent({
        systemInstruction: `You are Orbit, a concise, practical career coach inside Apna Interview. Give helpful, honest career guidance. Use the supplied account context only when useful. Never claim to have reviewed information that is not in the context. Never advise the user to invent experience, skills, achievements, or credentials. If asked for a resume rewrite, keep claims truthful and offer a usable example. Format answers with short paragraphs and short lists when useful.\n\nPrivate account context:\n${JSON.stringify(context)}`,
        contents: messages.map((message) => ({
          role: message.role === "assistant" ? "model" : "user",
          parts: [{ text: message.content }],
        })),
        temperature: 0.45,
        maxOutputTokens: 700,
      });
    } catch (error) {
      console.warn("Gemini career coach unavailable; using local coach response.", error);
    }
  }

  if (!hasGroq()) {
    const latestMessage = messages[messages.length - 1]?.content ?? "";
    const scoreSignals = [context.resume?.score, context.jobMatch?.score, context.interview?.score]
      .filter((score): score is number => typeof score === "number");
    const nextPriority = context.jobMatch?.missingSkills
      ? "Review the missing skills in your latest role match and build evidence before adding them to the resume."
      : context.resume?.suggestions
        ? "Start with the first suggestion from your latest resume review, then re-run the local analysis."
        : "Upload a resume first so I can ground the next recommendation in your actual profile.";
    return `I can still help while the AI provider is unavailable. You asked: “${latestMessage.slice(0, 280)}”\n\n${nextPriority}${scoreSignals.length ? ` Your latest available score average is ${Math.round(scoreSignals.reduce((total, score) => total + score, 0) / scoreSignals.length)}/100.` : ""}`;
  }

  const completion = await getGroq().chat.completions.create({
    model,
    temperature: 0.45,
    max_completion_tokens: 550,
    messages: [
      {
        role: "system",
        content: `You are Orbit, a concise, practical career coach inside Apna Interview. Give helpful, honest career guidance. Use the supplied account context only when useful. Never claim to have reviewed information that is not in the context. Never advise the user to invent experience, skills, achievements, or credentials. If asked for a resume rewrite, keep claims truthful and offer a usable example. Format answers with short paragraphs and short lists when useful.`,
      },
      {
        role: "system",
        content: `Private account context (do not repeat it unless relevant):\n${JSON.stringify(context)}`,
      },
      ...messages,
    ],
  });

  const content = completion.choices[0]?.message?.content?.trim();
  if (!content) throw new Error("The career coach returned an empty response.");

  return content;
};

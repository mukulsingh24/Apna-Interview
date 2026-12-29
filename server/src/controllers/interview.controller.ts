import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import prisma from "../config/prisma.js";
import {
  GenerateInterviewQuestions,
  interviewContext,
  EvaluateInterview,
  gradeStep,
  nextLevel,
  reviewGrades,
  retryEstimates,
  savedReview,
  type GradedAnswer,
  nextInterviewQuestion,
  transcribeAnswer,
} from "../services/api.service.js";

export const startInterview = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const { targetRole, difficulty, interviewType } = req.body;
    const cleanRole =
      typeof targetRole === "string" ? targetRole.trim().slice(0, 120) : "";
    const cleanDifficulty = typeof difficulty === "string" ? difficulty : "";
    const cleanInterviewType =
      typeof interviewType === "string" ? interviewType : "";
    const questionCount = req.body.length === "quick" ? 5 : 10;

    if (
      !cleanRole ||
      !["Easy", "Medium", "Hard"].includes(cleanDifficulty) ||
      !["Technical", "Behavioral", "Mixed", "HR"].includes(cleanInterviewType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Choose a role and valid interview settings.",
      });
    }

    const generatedQuestions = await GenerateInterviewQuestions(
      cleanRole,
      cleanDifficulty,
      cleanInterviewType,
      1,
      interviewContext(req.body.context),
    );

    const session = await prisma.interviewSession.create({
      data: {
        firebaseUid: req.user.uid,
        targetRole: cleanRole,
        difficulty: cleanDifficulty,
        interviewType: cleanInterviewType,
        totalQuestions: questionCount,
        questions: generatedQuestions.questions.map((q) => ({
          ...q,
          difficulty: cleanDifficulty,
        })),
        answers: [],
        status: "IN_PROGRESS",
      },
    });

    return res.status(201).json({
      success: true,
      session,
    });
  } catch (err) {
    console.error("INTERVIEW START ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Could not start the interview. Please try again.",
    });
  }
};

type TurnQuestion = {
  id: number;
  question: string;
  acknowledgment?: string;
  difficulty?: string;
  source?: GradedAnswer["source"];
};
type SessionSettings = {
  targetRole: string;
  difficulty: string;
  interviewType: string;
};

async function gradeAnswer(
  session: SessionSettings,
  current: TurnQuestion,
  answer: string,
  context: ReturnType<typeof interviewContext>,
) {
  const entry = {
    questionId: current.id,
    question: current.question,
    answer: answer.trim(),
  };
  const evaluation = await EvaluateInterview(
    session.targetRole,
    current.difficulty ?? session.difficulty,
    session.interviewType,
    [entry],
    context,
  );
  return {
    ...entry,
    ...(current.source && { source: current.source }),
    grade: evaluation.questionFeedback[0],
    hosted: evaluation.hosted,
  };
}

export const transcribeInterviewAnswer = async (
  req: AuthRequest,
  res: Response,
) => {
  if (!req.user) return res.sendStatus(401);
  const id = Number(req.params.id);
  const questionId = Number(req.params.questionId);
  const type = req.headers["content-type"]?.split(";")[0].toLowerCase();
  if (
    !Number.isSafeInteger(id) ||
    id < 1 ||
    !Number.isSafeInteger(questionId) ||
    questionId < 1 ||
    !type ||
    !["audio/webm", "audio/mp4", "audio/ogg"].includes(type) ||
    !Buffer.isBuffer(req.body) ||
    !req.body.length
  )
    return res.status(400).json({ message: "Invalid voice recording." });
  try {
    const session = await prisma.interviewSession.findFirst({
      where: { id, firebaseUid: req.user.uid, status: "IN_PROGRESS" },
      select: { questions: true },
    });
    if (
      !session ||
      !Array.isArray(session.questions) ||
      session.questions.length !== questionId
    )
      return res
        .status(409)
        .json({ message: "This question is no longer active." });
    const transcript = await transcribeAnswer(
      req.body,
      type === "audio/mp4" ? "audio/m4a" : type,
    );
    return res.json({ transcript });
  } catch {
    return res.status(503).json({
      message: "Voice transcription is unavailable. Please try again.",
    });
  }
};

export const advanceInterview = async (req: AuthRequest, res: Response) => {
  if (!req.user) return res.status(401).json({ message: "Unauthorized." });
  const id = Number(req.params.id);
  const { questionId, answer } = req.body ?? {};
  const silent = req.body?.silent === true && answer === "";
  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    !Number.isInteger(questionId) ||
    questionId < 1 ||
    typeof answer !== "string" ||
    (!silent && !answer.trim()) ||
    answer.length > 6000
  ) {
    return res
      .status(400)
      .json({ message: "Submit a valid question and answer." });
  }
  try {
    const where = { id, firebaseUid: req.user.uid };
    const session = await prisma.interviewSession.findFirst({ where });
    if (!session)
      return res.status(404).json({ message: "Interview session not found." });
    const questions = session.questions as TurnQuestion[];
    const answers = (session.answers ?? []) as GradedAnswer[];
    const current = questions[questionId - 1];
    if (
      session.status !== "IN_PROGRESS" ||
      questionId >= session.totalQuestions ||
      current?.id !== questionId ||
      answers.length < questionId - 1
    ) {
      return res
        .status(409)
        .json({ message: "This question is no longer active." });
    }
    // Replaying a saved answer (including a network retry) reuses its follow-up.
    if (
      answers[questionId - 1]?.answer === answer.trim() &&
      questions[questionId]
    )
      return res.json({ questions });

    if (questionId !== answers.length + 1)
      return res
        .status(409)
        .json({ message: "This answer has already been evaluated." });
    const context = interviewContext(req.body.context);
    const entry: GradedAnswer = silent
      ? { questionId, question: current.question, answer: "" }
      : await gradeAnswer(session, current, answer, context);
    const transcript = [...answers, entry];
    const level = current.difficulty ?? session.difficulty;
    const next = await nextInterviewQuestion(
      session.targetRole,
      level,
      session.interviewType,
      transcript.map(({ questionId, question, answer }) => ({
        questionId,
        question,
        answer: answer || "pass",
      })),
      false,
      context,
      entry.grade,
    );
    const updated = [
      ...questions.slice(0, questionId),
      {
        ...next,
        ...(silent && { acknowledgment: "Let’s move on to another question." }),
        difficulty: entry.grade
          ? nextLevel(level, gradeStep(entry.grade))
          : level,
      },
    ];
    const result = await prisma.interviewSession.updateMany({
      where: {
        ...where,
        status: "IN_PROGRESS",
        questions: { equals: questions },
      },
      data: { questions: updated, answers: transcript },
    });
    if (!result.count)
      return res
        .status(409)
        .json({ message: "The interview changed. Please try again." });
    return res.json({ questions: updated });
  } catch {
    return res
      .status(500)
      .json({ message: "Couldn’t prepare your next question. Try again." });
  }
};

export const completeInterview = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const sessionId = Number(req.params.id);
    const { answers } = req.body;

    if (
      !Number.isInteger(sessionId) ||
      sessionId <= 0 ||
      !answers ||
      !Array.isArray(answers)
    ) {
      return res.status(400).json({
        success: false,
        message: "Session ID and interview answers are required.",
      });
    }

    const session = await prisma.interviewSession.findFirst({
      where: {
        id: sessionId,
        firebaseUid: req.user.uid,
      },
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Interview session not found.",
      });
    }

    if (session.status === "COMPLETED") {
      // A lost completion response can be retried without scoring twice.
      const saved = session.answers as GradedAnswer[];
      if (
        session.feedback &&
        Array.isArray(saved) &&
        saved.length === answers.length &&
        saved.every(
          (turn, i) =>
            turn.questionId === answers[i]?.questionId &&
            typeof answers[i]?.answer === "string" &&
            turn.answer === answers[i].answer.trim(),
        )
      ) {
        return res.json({
          success: true,
          session,
          evaluation: session.feedback,
        });
      }
      return res.status(409).json({
        success: false,
        message: "This interview has already been completed.",
      });
    }

    // Skipped turns are server-recorded. Only actual answers belong in the review.
    const questions = session.questions as TurnQuestion[];
    const turns = (session.answers ?? []) as GradedAnswer[];
    const previous = turns.filter((t) => t.answer);
    if (
      !answers.length ||
      answers.length > session.totalQuestions ||
      answers.length < previous.length ||
      answers.length > previous.length + 1 ||
      !answers.every(
        (entry, i) =>
          entry?.questionId === (previous[i]?.questionId ?? turns.length + 1) &&
          questions[entry.questionId - 1]?.id === entry.questionId &&
          typeof entry.answer === "string" &&
          entry.answer.trim() &&
          entry.answer.length <= 6000 &&
          (!previous[i] || previous[i].answer === entry.answer.trim()),
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Send the answers in order, including all previously evaluated answers.",
      });
    }

    const graded = [...previous];
    const context = interviewContext(req.body.context);
    if (answers.length > previous.length) {
      const i = previous.length;
      graded.push(
        await gradeAnswer(
          session,
          questions[turns.length],
          answers[i].answer,
          context,
        ),
      );
    }
    const evaluation = await retryEstimates(
      session,
      questions,
      graded,
      reviewGrades(graded),
      context,
    );

    const updatedSession = await prisma.interviewSession.update({
      where: {
        id: session.id,
        firebaseUid: req.user.uid,
        status: "IN_PROGRESS",
        questions: { equals: questions },
      },
      data: {
        answers: graded.map(({ grade, hosted, ...entry }) => entry),
        feedback: evaluation,
        overallScore: evaluation.overallScore,
        status: "COMPLETED",
        completedAt: new Date(),
      },
    });

    return res.status(200).json({
      success: true,
      session: updatedSession,
      evaluation,
    });
  } catch (err) {
    console.error("INTERVIEW COMPLETE ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Could not save your interview review. Please try again.",
    });
  }
};

export const retryInterviewReview = async (req: AuthRequest, res: Response) => {
  if (!req.user) return res.sendStatus(401);
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1)
    return res.status(400).json({ message: "Invalid interview ID." });
  const where = { id, firebaseUid: req.user.uid, status: "COMPLETED" };
  try {
    const session = await prisma.interviewSession.findFirst({ where });
    if (!session?.feedback)
      return res.status(404).json({ message: "Interview review not found." });
    const answers = session.answers as GradedAnswer[];
    const previous = savedReview(session.feedback, answers);
    if (!previous)
      return res.status(409).json({ message: "This review can’t be retried." });
    if (!previous.questionFeedback.some((f) => f.method === "estimate"))
      return res.json({ evaluation: previous });
    const evaluation = await retryEstimates(
      session,
      session.questions as TurnQuestion[],
      answers,
      previous,
    );
    if (evaluation === previous)
      return res.status(503).json({
        message:
          "AI grading couldn’t finish. Your scores are unchanged. Try again later.",
      });
    const updated = await prisma.interviewSession.updateMany({
      where: { ...where, feedback: { equals: session.feedback } },
      data: { feedback: evaluation, overallScore: evaluation.overallScore },
    });
    if (!updated.count)
      return res
        .status(409)
        .json({
          message: "This review changed. Refresh to see your latest scores.",
        });
    return res.json({ evaluation });
  } catch {
    return res
      .status(500)
      .json({ message: "Couldn’t update your review. Try again later." });
  }
};

export const getInterviewHistory = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const history = await prisma.interviewSession.findMany({
      where: {
        firebaseUid: req.user.uid,
        status: "COMPLETED",
      },
      orderBy: {
        completedAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      history: history.map((session) => ({
        ...session,
        feedback:
          savedReview(session.feedback, session.answers as GradedAnswer[]) ??
          session.feedback,
      })),
    });
  } catch (err) {
    console.error("INTERVIEW HISTORY ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Could not load interview history. Please try again.",
    });
  }
};

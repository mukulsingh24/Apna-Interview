import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import prisma from "../config/prisma.js";
import {
  GenerateInterviewQuestions,
  EvaluateInterview,
} from "../services/api.service.js";

export const startInterview = async (
  req: AuthRequest,
  res: Response,
) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const { targetRole, difficulty, interviewType, totalQuestions } = req.body;
    const cleanRole = typeof targetRole === "string" ? targetRole.trim().slice(0, 120) : "";
    const cleanDifficulty = typeof difficulty === "string" ? difficulty : "";
    const cleanInterviewType = typeof interviewType === "string" ? interviewType : "";
    const questionCount = Number(totalQuestions);

    if (
      !cleanRole ||
      !["Easy", "Medium", "Hard"].includes(cleanDifficulty) ||
      !["Technical", "Behavioral", "Mixed"].includes(cleanInterviewType) ||
      !Number.isInteger(questionCount) ||
      questionCount < 3 ||
      questionCount > 10
    ) {
      return res.status(400).json({
        success: false,
        message: "Choose a role, valid interview settings, and between 3 and 10 questions.",
      });
    }

    const generatedQuestions = await GenerateInterviewQuestions(
      cleanRole,
      cleanDifficulty,
      cleanInterviewType,
      questionCount,
    );

    const session = await prisma.interviewSession.create({
      data: {
        firebaseUid: req.user.uid,
        targetRole: cleanRole,
        difficulty: cleanDifficulty,
        interviewType: cleanInterviewType,
        totalQuestions: questionCount,
        questions: generatedQuestions.questions,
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
      error: err instanceof Error ? err.message : "Unknown error",
    });
  }
};

export const completeInterview = async (
  req: AuthRequest,
  res: Response,
) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const sessionId = Number(req.params.id);
    const { answers } = req.body;

    if (!Number.isInteger(sessionId) || sessionId <= 0 || !answers || !Array.isArray(answers)) {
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
      return res.status(409).json({
        success: false,
        message: "This interview has already been completed.",
      });
    }

    const storedQuestions = Array.isArray(session.questions) ? session.questions : [];
    const validQuestions = storedQuestions.filter(
      (question): question is { id: number; question: string } =>
        typeof question === "object" &&
        question !== null &&
        "id" in question &&
        "question" in question &&
        typeof question.id === "number" &&
        typeof question.question === "string",
    );
    const cleanAnswers = answers
      .filter(
        (answer): answer is { questionId: number; answer: string } =>
          typeof answer === "object" &&
          answer !== null &&
          "questionId" in answer &&
          "answer" in answer &&
          typeof answer.questionId === "number" &&
          typeof answer.answer === "string" &&
          answer.answer.trim().length > 0,
      )
      .map((answer) => {
        const question = validQuestions.find((item) => item.id === answer.questionId);
        return question
          ? { questionId: question.id, question: question.question, answer: answer.answer.trim().slice(0, 6000) }
          : null;
      })
      .filter((answer): answer is { questionId: number; question: string; answer: string } => Boolean(answer));

    const uniqueAnswers = [...new Map(cleanAnswers.map((answer) => [answer.questionId, answer])).values()];

    if (uniqueAnswers.length !== validQuestions.length) {
      return res.status(400).json({
        success: false,
        message: "Please answer every generated interview question before scoring.",
      });
    }

    const evaluation = await EvaluateInterview(
      String(session.targetRole),
      String(session.difficulty),
      String(session.interviewType),
      uniqueAnswers,
    );

    const updatedSession = await prisma.interviewSession.update({
      where: {
        id: session.id,
      },
      data: {
        answers: uniqueAnswers,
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
      error: err instanceof Error ? err.message : "Unknown error",
    });
  }
};

export const getInterviewHistory = async (
  req: AuthRequest,
  res: Response,
) => {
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
      history,
    });
  } catch (err) {
    console.error("INTERVIEW HISTORY ERROR:", err);

    return res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    });
  }
};

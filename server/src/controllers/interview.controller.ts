import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import prisma from "../config/prisma.js";
import {
  GenerateInterviewQuestions,
  interviewContext,
  EvaluateInterview,
  nextInterviewQuestion,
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
      !["Technical", "Behavioral", "Mixed"].includes(cleanInterviewType)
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
        questions: generatedQuestions.questions,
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

type TurnQuestion = { id: number; question: string; acknowledgment?: string };
type TurnAnswer = { questionId: number; question: string; answer: string };

export const advanceInterview = async (req: AuthRequest, res: Response) => {
  if (!req.user) return res.status(401).json({ message: "Unauthorized." });
  const id = Number(req.params.id);
  const { questionId, answer } = req.body ?? {};
  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    !Number.isInteger(questionId) ||
    questionId < 1 ||
    typeof answer !== "string" ||
    !answer.trim() ||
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
    const answers = (session.answers ?? []) as TurnAnswer[];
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

    const transcript = answers.slice(0, questionId - 1);
    transcript.push({
      questionId,
      question: current.question,
      answer: answer.trim(),
    });
    const next = await nextInterviewQuestion(
      session.targetRole,
      session.difficulty,
      session.interviewType,
      transcript,
      req.body.needsSupport === true,
      interviewContext(req.body.context),
    );
    // Editing a previous answer invalidates the rest of that branch.
    const updated = [...questions.slice(0, questionId), next];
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
      const saved = session.answers as TurnAnswer[];
      if (
        session.feedback &&
        Array.isArray(saved) &&
        saved.length === answers.length &&
        saved.every((turn, i) =>
          turn.questionId === answers[i]?.questionId &&
          typeof answers[i]?.answer === "string" &&
          turn.answer === answers[i].answer.trim()
        )
      ) {
        return res.json({ success: true, session, evaluation: session.feedback });
      }
      return res.status(409).json({
        success: false,
        message: "This interview has already been completed.",
      });
    }

    const storedQuestions = Array.isArray(session.questions)
      ? session.questions
      : [];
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
        const question = validQuestions.find(
          (item) => item.id === answer.questionId,
        );
        return question
          ? {
              questionId: question.id,
              question: question.question,
              answer: answer.answer.trim().slice(0, 6000),
            }
          : null;
      })
      .filter(
        (
          answer,
        ): answer is { questionId: number; question: string; answer: string } =>
          Boolean(answer),
      );

    const uniqueAnswers = [
      ...new Map(
        cleanAnswers.map((answer) => [answer.questionId, answer]),
      ).values(),
    ];

    const previous = (session.answers ?? []) as TurnAnswer[];
    if (
      validQuestions.length !== session.totalQuestions ||
      uniqueAnswers.length !== validQuestions.length ||
      previous.some(
        (entry) =>
          uniqueAnswers.find((a) => a.questionId === entry.questionId)
            ?.answer !== entry.answer,
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Please answer every generated interview question before scoring.",
      });
    }

    const evaluation = await EvaluateInterview(
      String(session.targetRole),
      String(session.difficulty),
      String(session.interviewType),
      uniqueAnswers,
      interviewContext(req.body.context),
    );

    const updatedSession = await prisma.interviewSession.update({
      where: {
        id: session.id,
        firebaseUid: req.user.uid,
        status: "IN_PROGRESS",
        questions: { equals: validQuestions },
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
      message: "Could not save your interview review. Please try again.",
    });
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
      history,
    });
  } catch (err) {
    console.error("INTERVIEW HISTORY ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Could not load interview history. Please try again.",
    });
  }
};

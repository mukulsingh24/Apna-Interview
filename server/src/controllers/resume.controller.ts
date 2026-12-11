import { Response } from "express";
import { PDFParse } from "pdf-parse";
import { analyzeResumeLocally } from "../services/ats.service.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import store from "../config/store.js";

export const uploadResume = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No resume uploaded.",
      });
    }

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const parser = new PDFParse({ data: req.file.buffer });
    const data = await parser.getText();
    await parser.destroy();

    const analysis = analyzeResumeLocally(data.text);

    const savedAnalysis = await store.resumeAnalysis.create({
      data: {
        firebaseUid: req.user.uid,
        fileName: req.file.originalname,
        atsScore: analysis.atsScore,
        summary: analysis.summary,
        strengths: analysis.strengths,
        weaknesses: analysis.weaknesses,
        missingSections: analysis.missingSections,
        suggestions: analysis.suggestions,
      },
    });

    return res.status(200).json({
      success: true,
      analysis: savedAnalysis,
      resumeText: data.text,
    });
  } catch (err) {
    console.error("ERROR:", err);

    return res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    });
  }
};

export const getResumeHistory = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const history = await store.resumeAnalysis.findMany({
      where: {
        firebaseUid: req.user.uid,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      history,
    });
  } catch (err) {
    console.error("HISTORY ERROR:", err);

    return res.status(500).json({
      success: false,
      error: err instanceof Error ? err.message : "Unknown error",
    });
  }
};

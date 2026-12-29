import { Response } from "express";
import { extractText } from "unpdf";
import {
  InvalidDocument,
  unpackReport,
  analyzeResumeLocally,
} from "../services/ats.service.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import prisma from "../config/prisma.js";

export const uploadResume = async (req: AuthRequest, res: Response) => {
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

    if (req.file.buffer.subarray(0, 5).toString() !== "%PDF-")
      throw new InvalidDocument("Choose a valid PDF resume.");
    const data = await extractText(new Uint8Array(req.file.buffer), {
      mergePages: true,
    }).catch(() => {
      throw new InvalidDocument(
        "We couldn’t open this PDF. Export a new copy without password protection.",
      );
    });

    const analysis = analyzeResumeLocally(data.text);

    const savedAnalysis = await prisma.resumeAnalysis.create({
      data: {
        firebaseUid: req.user.uid,
        fileName: req.file.originalname,
        atsScore: analysis.atsScore,
        summary: analysis.summary,
        strengths: { items: analysis.strengths, factors: analysis.factors },
        weaknesses: analysis.weaknesses,
        missingSections: analysis.missingSections,
        suggestions: analysis.suggestions,
      },
    });

    return res.status(200).json({
      success: true,
      analysis: { ...unpackReport(savedAnalysis), examples: analysis.examples },
      resumeText: data.text,
    });
  } catch (err) {
    if (err instanceof InvalidDocument)
      return res.status(422).json({ message: err.message });
    console.error("Resume upload failed");

    return res.status(500).json({
      success: false,
      message: "Could not save your resume analysis. Please try again.",
    });
  }
};

export const getResumeHistory = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const history = await prisma.resumeAnalysis.findMany({
      where: {
        firebaseUid: req.user.uid,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      history: history.map(unpackReport),
    });
  } catch {
    console.error("Resume history failed");

    return res.status(500).json({
      success: false,
      message: "Could not load resume history. Please try again.",
    });
  }
};

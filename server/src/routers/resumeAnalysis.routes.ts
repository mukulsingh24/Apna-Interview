import { unpackReport } from "../services/ats.service.js";
import { Router } from "express";
import prisma from "../config/prisma.js";
import {
  verifyFirebaseToken,
  type AuthRequest,
} from "../middleware/auth.middleware.js";

const router = Router();

router.use(verifyFirebaseToken);

router.get("/", async (req: AuthRequest, res) => {
  try {
    if (!req.user)
      return res.status(401).json({ success: false, message: "Unauthorized." });

    const analyses = await prisma.resumeAnalysis.findMany({
      where: {
        firebaseUid: req.user.uid,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.json({
      success: true,
      analyses: analyses.map(unpackReport),
    });
  } catch (error) {
    console.error("Fetch resume analysis error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch resume analyses.",
    });
  }
});

router.get("/latest", async (req: AuthRequest, res) => {
  try {
    if (!req.user)
      return res.status(401).json({ success: false, message: "Unauthorized." });

    const analysis = await prisma.resumeAnalysis.findFirst({
      where: {
        firebaseUid: req.user.uid,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.json({
      success: true,
      analysis: analysis && unpackReport(analysis),
    });
  } catch (error) {
    console.error("Fetch latest resume analysis error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch latest resume analysis.",
    });
  }
});

export default router;

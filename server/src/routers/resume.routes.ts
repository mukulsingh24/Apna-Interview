import { perUserLimit } from "../middleware/rateLimit.js";
import {
  InvalidDocument,
  analyzeResumeLocally,
} from "../services/ats.service.js";
import { Router, type RequestHandler } from "express";
import {
  uploadResume,
  getResumeHistory,
} from "../controllers/resume.controller.js";
import { verifyFirebaseToken } from "../middleware/auth.middleware.js";
import { parseResume } from "../middleware/upload.middleware.js";

const router = Router();
router.use(verifyFirebaseToken);

const previewResume: RequestHandler<
  Record<string, never>,
  { analysis: ReturnType<typeof analyzeResumeLocally> } | { message: string },
  { resumeText?: unknown }
> = (req, res) => {
  const resumeText = req.body?.resumeText;
  if (typeof resumeText !== "string" || !resumeText.trim()) {
    res.status(400).json({ message: "Enter resume text." });
    return;
  }
  try {
    res.json({ analysis: analyzeResumeLocally(resumeText) });
  } catch (error) {
    if (error instanceof InvalidDocument) {
      res.status(422).json({ message: error.message });
      return;
    }
    res.status(500).json({ message: "Could not preview your resume. Please try again." });
  }
};

router.post("/preview", perUserLimit(90), previewResume);
router.post("/upload", perUserLimit(10), parseResume, uploadResume);
router.get("/history", getResumeHistory);

export default router;

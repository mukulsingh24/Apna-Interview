import {
  InvalidDocument,
  analyzeResumeLocally,
} from "../services/ats.service.js";
import express from "express";
import multer from "multer";
import {
  uploadResume,
  getResumeHistory,
} from "../controllers/resume.controller.js";
import { verifyFirebaseToken } from "../middleware/auth.middleware.js";
const router = express.Router();

const upload = multer({
  limits: { fileSize: 4 * 1024 * 1024 },
  storage: multer.memoryStorage(),
});

router.post("/preview", verifyFirebaseToken, (req, res) => {
  if (typeof req.body?.resumeText !== "string")
    return res.status(400).json({ message: "Enter resume text." });
  try {
    return res.json({ analysis: analyzeResumeLocally(req.body.resumeText) });
  } catch (error) {
    if (error instanceof InvalidDocument)
      return res.status(422).json({ message: error.message });
    throw error;
  }
});
router.post(
  "/upload",
  verifyFirebaseToken,
  (req, res, next) =>
    upload.single("resume")(req, res, (error) =>
      error
        ? res.status(400).json({ message: "Choose a single PDF under 4 MB." })
        : next(),
    ),
  uploadResume,
);
router.get("/history", verifyFirebaseToken, getResumeHistory);
export default router;

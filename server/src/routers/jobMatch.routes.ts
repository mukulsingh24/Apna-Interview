import { searchJobs } from "../services/jobs.service.js";
import express from "express";
import {
  analyzeJobMatch,
  getJobMatchHistory,
} from "../controllers/jobMatch.controller.js";
import { verifyFirebaseToken } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/analyze", verifyFirebaseToken, analyzeJobMatch);

router.get("/history", verifyFirebaseToken, getJobMatchHistory);

router.post("/search", verifyFirebaseToken, async (req, res) => {
  const resume = req.body?.resumeText ?? "";
  if (typeof resume !== "string" || resume.length > 100000) {
    return res.status(400).json({ message: "Please use a shorter resume." });
  }
  res.set("Cache-Control", "private, no-store");
  try {
    res.json(await searchJobs(resume.trim()));
  } catch {
    res
      .status(503)
      .json({ message: "Job boards are unavailable. Please retry shortly." });
  }
});

export default router;

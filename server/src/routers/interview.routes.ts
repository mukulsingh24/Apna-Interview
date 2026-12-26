import express from "express";
import { verifyFirebaseToken } from "../middleware/auth.middleware.js";
import {
  startInterview,
  completeInterview,
  advanceInterview,
  transcribeInterviewAnswer,
  getInterviewHistory,
} from "../controllers/interview.controller.js";
const router = express.Router();

router.post("/start", verifyFirebaseToken, startInterview);

router.post(
  "/:id/voice/:questionId",
  verifyFirebaseToken,
  express.raw({ type: ["audio/webm", "audio/mp4", "audio/ogg"], limit: "3mb" }),
  transcribeInterviewAnswer,
);

router.post("/:id/next", verifyFirebaseToken, advanceInterview);

router.post("/:id/complete", verifyFirebaseToken, completeInterview);

router.get("/history", verifyFirebaseToken, getInterviewHistory);

export default router;

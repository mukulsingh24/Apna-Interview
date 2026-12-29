import { perUserLimit } from "../middleware/rateLimit.js";
import express from "express";
import { verifyFirebaseToken } from "../middleware/auth.middleware.js";
import {
  startInterview,
  completeInterview,
  retryInterviewReview,
  advanceInterview,
  transcribeInterviewAnswer,
  getInterviewHistory,
} from "../controllers/interview.controller.js";
const router = express.Router();

router.post("/start", verifyFirebaseToken, perUserLimit(6), startInterview);

router.post(
  "/:id/voice/:questionId",
  verifyFirebaseToken,
  perUserLimit(20),
  express.raw({
    type: ["audio/webm", "audio/mp4", "audio/ogg"],
    limit: "3mb",
    inflate: false,
  }),
  transcribeInterviewAnswer,
);

router.post(
  "/:id/next",
  verifyFirebaseToken,
  perUserLimit(30),
  advanceInterview,
);

router.post(
  "/:id/complete",
  verifyFirebaseToken,
  perUserLimit(12),
  completeInterview,
);

router.post(
  "/:id/retry-review",
  verifyFirebaseToken,
  perUserLimit(6),
  retryInterviewReview,
);

router.get("/history", verifyFirebaseToken, getInterviewHistory);

export default router;

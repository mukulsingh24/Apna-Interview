import { perUserLimit } from "../middleware/rateLimit.js";
import express from "express";
import { chatWithCareerCoach } from "../controllers/chat.controller.js";
import { verifyFirebaseToken } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/", verifyFirebaseToken, perUserLimit(15), chatWithCareerCoach);

export default router;

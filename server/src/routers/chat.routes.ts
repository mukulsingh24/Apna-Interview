import express from "express";
import { chatWithCareerCoach } from "../controllers/chat.controller.js";
import { verifyFirebaseToken } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/", verifyFirebaseToken, chatWithCareerCoach);

export default router;

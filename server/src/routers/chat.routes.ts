import express from "express";
import { chatWithCareerCoach } from "../controllers/chat.controller";
import { verifyFirebaseToken } from "../middleware/auth.middleware";

const router = express.Router();

router.post("/", verifyFirebaseToken, chatWithCareerCoach);

export default router;

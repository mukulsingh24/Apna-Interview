import express from "express";
import dotenv from "dotenv";
import resumeRoutes from "./routers/resume.routes";
import cors from "cors";
import profileRoutes from "./routers/profile.routes";
import resumeAnalysisRoutes from "./routers/resumeAnalysis.routes";
import jobMatchRoutes from "./routers/jobMatch.routes";
import interviewRoutes from "./routers/interview.routes";
import chatRoutes from "./routers/chat.routes";
import prisma from "./config/prisma";
dotenv.config();
const PORT = process.env.PORT || 5050;
const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "1mb" }));

const allowedOrigins = process.env.CLIENT_ORIGIN?.split(",").map((origin) => origin.trim()).filter(Boolean);
app.use(
  cors({
    origin: allowedOrigins?.length ? allowedOrigins : true,
  }),
);

app.get("/", (_req, res) => {
  res.json({ service: "apna-interview-api", status: "ok" });
});
app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: "ok", database: "connected" });
  } catch {
    res.status(503).json({ status: "degraded", database: "unavailable" });
  }
});
app.use("/api/resume", resumeRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/resume-analysis-history", resumeAnalysisRoutes);
app.use("/api/job-match", jobMatchRoutes);
app.use("/api/interview", interviewRoutes);
app.use("/api/chat", chatRoutes);
app.listen(PORT, () => {
  console.log(`Server Started on port ${PORT}`);
});

import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import chatRoutes from "./routers/chat.routes.js";
import interviewRoutes from "./routers/interview.routes.js";
import jobMatchRoutes from "./routers/jobMatch.routes.js";
import profileRoutes from "./routers/profile.routes.js";
import resumeAnalysisRoutes from "./routers/resumeAnalysis.routes.js";
import resumeRoutes from "./routers/resume.routes.js";
import prisma, { databaseName } from "./config/prisma.js";

dotenv.config();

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
  res.json({ service: "apna-interview-api", status: "ok", database: databaseName });
});

app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: "ok", database: databaseName });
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

export default app;

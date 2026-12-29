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
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use((_req, res, next) => {
  res.set({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Referrer-Policy": "no-referrer",
  });
  next();
});

const allowedOrigins = (
  process.env.CLIENT_ORIGIN ||
  (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000")
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(
    (origin) =>
      /^https?:\/\//.test(origin) &&
      URL.canParse(origin) &&
      new URL(origin).origin === origin,
  );
app.use(
  cors({
    origin: allowedOrigins,
    methods: ["GET", "POST", "PUT", "PATCH", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
  }),
);
app.use(express.json({ limit: "1mb", inflate: false }));

app.get("/", (_req, res) => {
  res.json({
    service: "apna-interview-api",
    status: "ok",
    database: databaseName,
  });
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

// Body parser errors can include the original payload. Never echo or log it.
const handleError: express.ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error?.status;
  if (status === 400 || status === 413 || status === 415) {
    res.status(status).json({
      message: status === 413 ? "Request too large." : "Invalid request body.",
    });
    return;
  }
  res.status(500).json({ message: "Could not process the request." });
};
app.use(handleError);

export default app;

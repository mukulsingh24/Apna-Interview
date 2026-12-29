import { perUserLimit } from "../middleware/rateLimit.js";
import { searchJobs } from "../services/jobs.service.js";
import { validListing } from "../services/jobBoards.js";
import prisma from "../config/prisma.js";
import type { AuthRequest } from "../middleware/auth.middleware.js";
import express from "express";
import {
  analyzeJobMatch,
  getJobMatchHistory,
} from "../controllers/jobMatch.controller.js";
import { verifyFirebaseToken } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/analyze", verifyFirebaseToken, perUserLimit(90), analyzeJobMatch);

router.get("/history", verifyFirebaseToken, getJobMatchHistory);

router.get(
  "/applications",
  verifyFirebaseToken,
  async (req: AuthRequest, res) => {
    res.set("Cache-Control", "private, no-store");
    try {
      const applications = await prisma.jobApplication.findMany({
        where: { firebaseUid: req.user!.uid },
        omit: { firebaseUid: true },
        orderBy: { openedAt: "desc" },
      });
      res.json({ applications });
    } catch {
      res.status(500).json({ message: "Could not load application history." });
    }
  },
);

router.post(
  "/applications",
  verifyFirebaseToken,
  async (req: AuthRequest, res) => {
    const { title, company, apply, source, location } = req.body ?? {};
    const job = { title, company, apply, source, location };
    if (!validListing(job))
      return res.status(400).json({ message: "Invalid job listing." });
    const firebaseUid = req.user!.uid;
    try {
      const application = await prisma.jobApplication.upsert({
        where: { firebaseUid_apply: { firebaseUid, apply } },
        create: { ...job, firebaseUid, appliedAt: new Date() },
        update: { openedAt: new Date(), appliedAt: new Date() },
        omit: { firebaseUid: true },
      });
      res.json({ application });
    } catch {
      res
        .status(500)
        .json({ message: "Could not save this opening to History." });
    }
  },
);

router.patch(
  "/applications/:id",
  verifyFirebaseToken,
  async (req: AuthRequest, res) => {
    const id = Number(req.params.id);
    const applied = req.body?.applied;
    if (!Number.isSafeInteger(id) || id <= 0 || typeof applied !== "boolean")
      return res.status(400).json({ message: "Invalid application update." });
    try {
      const [application] = await prisma.jobApplication.updateManyAndReturn({
        where: { firebaseUid: req.user!.uid, id },
        data: { appliedAt: applied ? new Date() : null },
        omit: { firebaseUid: true },
      });
      if (!application)
        return res.status(404).json({ message: "Application not found." });
      res.json({ application });
    } catch {
      res.status(500).json({ message: "Could not update this application." });
    }
  },
);

const refreshLimit = perUserLimit(5);
router.post(
  "/search",
  verifyFirebaseToken,
  perUserLimit(90),
  (req, res, next) => {
    if (req.body?.refresh === true) return refreshLimit(req, res, next);
    next();
  },
  async (req, res) => {
    const resume = req.body?.resumeText ?? "";
    if (typeof resume !== "string" || resume.length > 100000) {
      return res.status(400).json({ message: "Please use a shorter resume." });
    }
    res.set("Cache-Control", "private, no-store");
    try {
      const { page = 1, refresh, remote, newest, ...filters } = req.body ?? {};
      if (
        !Number.isInteger(page) ||
        page < 1 ||
        page > 10000 ||
        [
          "role",
          "location",
          "keyword",
          "mode",
          "type",
          "company",
          "category",
          "level",
        ].some(
          (key) =>
            filters[key] !== undefined &&
            (typeof filters[key] !== "string" || filters[key].length > 200),
        )
      )
        return res
          .status(400)
          .json({ message: "Invalid page or search filters." });
      res.json(
        await searchJobs(resume.trim(), {
          ...filters,
          page,
          refresh: refresh === true,
          remote: remote === true,
          newest: newest === true,
        }),
      );
    } catch {
      res
        .status(503)
        .json({ message: "Job boards are unavailable. Please retry shortly." });
    }
  },
);

export default router;

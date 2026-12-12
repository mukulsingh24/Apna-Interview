import { Response } from "express";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.middleware.js";
import { generateCareerCoachReply, type CareerCoachMessage } from "../services/api.service.js";

export const chatWithCareerCoach = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized." });
    }

    const candidateMessages: unknown[] = Array.isArray(req.body.messages) ? req.body.messages : [];
    const messages = candidateMessages
      .filter(
        (message: unknown): message is CareerCoachMessage =>
          typeof message === "object" &&
          message !== null &&
          "role" in message &&
          "content" in message &&
          (message.role === "user" || message.role === "assistant") &&
          typeof message.content === "string" &&
          message.content.trim().length > 0,
      )
      .slice(-12)
      .map((message: CareerCoachMessage) => ({
        ...message,
        content: message.content.trim().slice(0, 1600),
      }));

    if (!messages.length || messages[messages.length - 1].role !== "user") {
      return res.status(400).json({
        success: false,
        message: "Send at least one user message to the career coach.",
      });
    }

    const [profile, resume, jobMatch, interview] = await Promise.all([
      prisma.profile.findUnique({ where: { firebaseUid: req.user.uid } }),
      prisma.resumeAnalysis.findFirst({
        where: { firebaseUid: req.user.uid },
        orderBy: { createdAt: "desc" },
      }),
      prisma.jobMatchAnalysis.findFirst({
        where: { firebaseUid: req.user.uid },
        orderBy: { createdAt: "desc" },
      }),
      prisma.interviewSession.findFirst({
        where: { firebaseUid: req.user.uid, status: "COMPLETED" },
        orderBy: { completedAt: "desc" },
      }),
    ]);

    const reply = await generateCareerCoachReply(messages, {
      profile: profile
        ? {
            targetRole: typeof profile.targetRole === "string" ? profile.targetRole : null,
            experienceLevel: typeof profile.experienceLevel === "string" ? profile.experienceLevel : null,
            education: typeof profile.education === "string" ? profile.education : null,
            skills: Array.isArray(profile.skills) ? profile.skills.filter((skill): skill is string => typeof skill === "string") : [],
          }
        : null,
      resume: resume
        ? {
            score: typeof resume.atsScore === "number" ? resume.atsScore : 0,
            summary: typeof resume.summary === "string" ? resume.summary : "",
            suggestions: resume.suggestions,
          }
        : null,
      jobMatch: jobMatch
        ? {
            score: typeof jobMatch.atsScore === "number" ? jobMatch.atsScore : 0,
            missingSkills: jobMatch.missingSkills,
            suggestions: jobMatch.suggestions,
          }
        : null,
      interview: interview
        ? { score: typeof interview.overallScore === "number" ? interview.overallScore : null, feedback: interview.feedback }
        : null,
    });

    return res.status(200).json({ success: true, reply });
  } catch (error) {
    console.error("CAREER COACH ERROR:", error);
    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "The career coach is unavailable right now.",
    });
  }
};

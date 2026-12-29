import { Response } from "express";
import prisma from "../config/prisma.js";
import { AuthRequest } from "../middleware/auth.middleware.js";

export const saveProfile = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const {
      fullName,
      targetRole,
      experienceLevel,
      education,
      skills = [],
    } = req.body ?? {};
    const validText = (value: unknown, max: number) =>
      typeof value === "string" && value.length <= max && !value.includes("\0");

    if (!validText(fullName, 90) || !fullName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Enter a name of up to 90 characters.",
      });
    }
    if (
      (targetRole != null && !validText(targetRole, 120)) ||
      (experienceLevel != null && !validText(experienceLevel, 60)) ||
      (education != null && !validText(education, 180)) ||
      !Array.isArray(skills) ||
      skills.length > 100 ||
      skills.some((skill) => !validText(skill, 100) || !skill.trim())
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Check your profile fields. Use up to 100 skills of 100 characters each.",
      });
    }
    const fields = {
      fullName: fullName.trim(),
      targetRole: targetRole?.trim(),
      experienceLevel: experienceLevel?.trim(),
      education: education?.trim(),
      skills: skills.map((skill) => skill.trim()),
    };

    const profile = await prisma.profile.upsert({
      where: {
        firebaseUid: req.user.uid,
      },
      update: fields,
      create: { firebaseUid: req.user.uid, ...fields },
    });

    return res.status(200).json({
      success: true,
      message: "Profile saved successfully.",
      profile,
    });
  } catch {
    console.error("PROFILE SAVE ERROR");

    return res.status(500).json({
      success: false,
      message: "Failed to save profile.",
    });
  }
};

export const getProfile = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const profile = await prisma.profile.findUnique({
      where: {
        firebaseUid: req.user.uid,
      },
    });

    if (!profile) {
      return res.status(200).json({
        success: true,
        profile: null,
      });
    }

    return res.status(200).json({
      success: true,
      profile,
    });
  } catch {
    console.error("PROFILE FETCH ERROR");

    return res.status(500).json({
      success: false,
      message: "Failed to fetch profile.",
    });
  }
};

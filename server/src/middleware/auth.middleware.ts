import { Request, Response, NextFunction } from "express";
import { adminAuth } from "../config/firebaseAdmin.js";

export interface AuthRequest extends Request {
  user?: {
    uid: string;
  };
}

export const verifyFirebaseToken = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const authorization = req.headers.authorization;

    const token = authorization?.match(/^Bearer ([^\s,]+)$/i)?.[1];
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized.",
      });
    }

    const decodedToken = await adminAuth.verifyIdToken(token);

    req.user = {
      uid: decodedToken.uid,
    };

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token.",
    });
  }
};

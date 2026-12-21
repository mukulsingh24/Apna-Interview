import type { RequestHandler } from "express";
import multer from "multer";

const readResume = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1, fields: 0 },
}).single("resume");

export const parseResume: RequestHandler = (req, res, next) => {
  readResume(req, res, (error: unknown) => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({ message: "Choose a PDF no larger than 4 MB." });
      return;
    }
    res.status(400).json({ message: "Upload a single PDF in the resume field." });
  });
};

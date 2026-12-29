import type { RequestHandler } from "express";
import type { AuthRequest } from "./auth.middleware.js";

// A per-instance burst limit. Never use client-supplied IDs or proxy headers.
export function perUserLimit(max: number, duration = 60_000): RequestHandler {
  const counts = new Map<string, number>();
  let resetAt = 0;
  return (req: AuthRequest, res, next) => {
    if (!req.user) {
      res.sendStatus(401);
      return;
    }
    const now = Date.now();
    if (now >= resetAt) {
      counts.clear();
      resetAt = now + duration;
    }
    const uid = req.user.uid;
    const count = counts.get(uid) ?? 0;
    if (count >= max || (count === 0 && counts.size >= 10_000)) {
      res.set("Retry-After", String(Math.ceil((resetAt - now) / 1000)));
      res
        .status(429)
        .json({
          message: "Too many requests. Please wait a moment and try again.",
        });
      return;
    }
    counts.set(uid, count + 1);
    next();
  };
}

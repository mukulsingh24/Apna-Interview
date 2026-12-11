-- Keep the user-scoped history and dashboard queries fast as records grow.
CREATE INDEX "ResumeAnalysis_firebaseUid_createdAt_idx"
ON "ResumeAnalysis"("firebaseUid", "createdAt" DESC);

CREATE INDEX "JobMatchAnalysis_firebaseUid_createdAt_idx"
ON "JobMatchAnalysis"("firebaseUid", "createdAt" DESC);

CREATE INDEX "InterviewSession_firebaseUid_status_completedAt_idx"
ON "InterviewSession"("firebaseUid", "status", "completedAt" DESC);

CREATE TABLE "JobApplication" (
    "id" SERIAL PRIMARY KEY,
    "firebaseUid" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "apply" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "appliedAt" TIMESTAMP(3)
);

CREATE UNIQUE INDEX "JobApplication_firebaseUid_apply_key" ON "JobApplication"("firebaseUid", "apply");
ALTER TABLE "JobApplication" ENABLE ROW LEVEL SECURITY;

CREATE TABLE "bank_slips" ("orderId" TEXT PRIMARY KEY REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE, "content" BYTEA NOT NULL, "mime" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'PENDING', "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "reviewedAt" TIMESTAMP(3), "reviewedBy" TEXT, "reference" TEXT UNIQUE, "reason" TEXT);
CREATE TABLE "payment_audits" ("id" TEXT PRIMARY KEY, "orderId" TEXT NOT NULL, "actorId" TEXT NOT NULL, "action" TEXT NOT NULL, "reference" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "payment_audits_orderId_idx" ON "payment_audits"("orderId");
CREATE TABLE "email_jobs" ("id" TEXT PRIMARY KEY, "recipient" TEXT NOT NULL, "subject" TEXT NOT NULL, "body" TEXT NOT NULL, "attempts" INTEGER NOT NULL DEFAULT 0, "nextAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "sentAt" TIMESTAMP(3), "leaseUntil" TIMESTAMP(3));
CREATE INDEX "email_jobs_sentAt_nextAt_idx" ON "email_jobs"("sentAt", "nextAt");

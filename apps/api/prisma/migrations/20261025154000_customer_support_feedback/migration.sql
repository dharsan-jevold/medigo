ALTER TABLE "CustomerSupportMessage"
ADD COLUMN "feedback" TEXT,
ADD COLUMN "feedbackSentAt" TIMESTAMP(3),
ADD COLUMN "resolvedAt" TIMESTAMP(3);

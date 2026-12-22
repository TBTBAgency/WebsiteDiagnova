-- Pembatalan demo oleh admin (status CRM 5 = Dibatalkan).
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "cancelled_at" TIMESTAMP(3);
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "cancelled_by" VARCHAR(100);
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "cancellation_reason" TEXT;

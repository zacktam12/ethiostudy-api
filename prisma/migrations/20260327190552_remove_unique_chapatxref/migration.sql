-- DropIndex
DROP INDEX "payments_chapaTxRef_key";

-- CreateIndex
CREATE INDEX "payments_chapaTxRef_idx" ON "payments"("chapaTxRef");

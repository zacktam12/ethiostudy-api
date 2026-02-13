-- CreateIndex
CREATE INDEX "courses_teacherId_idx" ON "courses"("teacherId");

-- CreateIndex
CREATE INDEX "courses_categoryId_idx" ON "courses"("categoryId");

-- CreateIndex
CREATE INDEX "courses_status_createdAt_idx" ON "courses"("status", "createdAt");

-- CreateIndex
CREATE INDEX "courses_status_totalEnrollments_idx" ON "courses"("status", "totalEnrollments");

-- CreateIndex
CREATE INDEX "courses_status_totalRating_idx" ON "courses"("status", "totalRating");

-- CreateIndex
CREATE INDEX "courses_status_price_idx" ON "courses"("status", "price");

-- CreateIndex
CREATE INDEX "courses_educationalLevel_idx" ON "courses"("educationalLevel");

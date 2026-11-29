-- CreateTable
CREATE TABLE "TvuAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tvuUsername" TEXT NOT NULL,
    "encryptedPassword" TEXT NOT NULL,
    "studentName" TEXT,
    "semesterLabel" TEXT,
    "cachedData" JSONB,
    "lastSyncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TvuAccount_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TvuAccount_userId_key" ON "TvuAccount"("userId");

-- AddForeignKey
ALTER TABLE "TvuAccount" ADD CONSTRAINT "TvuAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

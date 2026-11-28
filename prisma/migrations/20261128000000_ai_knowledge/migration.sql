-- CreateEnum
CREATE TYPE "AiTopic" AS ENUM ('SCHEDULE', 'EXAM', 'ACADEMIC', 'FAQ');

-- CreateTable
CREATE TABLE "ClassSchedule" (
    "id" TEXT NOT NULL,
    
    "studentCode" TEXT,
    "subjectCode" TEXT,
    "groupCode" TEXT,
    "subjectName" TEXT NOT NULL,
    "dayOfWeek" TEXT NOT NULL,
    "timeSlot" TEXT NOT NULL,
    "room" TEXT NOT NULL,
    "lecturer" TEXT,
    "examDate" TEXT,
    "examTime" TEXT,
    "examRoom" TEXT,
    "note" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiKnowledge" (
    "id" TEXT NOT NULL,
    "topic" "AiTopic" NOT NULL DEFAULT 'SCHEDULE',
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiKnowledge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ClassSchedule_studentCode_idx" ON "ClassSchedule"("studentCode");

-- CreateIndex
CREATE INDEX "ClassSchedule_subjectCode_idx" ON "ClassSchedule"("subjectCode");

-- CreateIndex
CREATE INDEX "AiKnowledge_topic_active_idx" ON "AiKnowledge"("topic", "active");

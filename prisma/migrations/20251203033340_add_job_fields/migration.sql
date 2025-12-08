-- AlterTable
ALTER TABLE "public"."Job" ADD COLUMN     "benefitsList" JSONB,
ADD COLUMN     "coverImageUrl" TEXT,
ADD COLUMN     "expiryDate" TIMESTAMP(3),
ADD COLUMN     "jobSetting" TEXT,
ADD COLUMN     "missionImageUrl" TEXT,
ADD COLUMN     "missionValues" TEXT;

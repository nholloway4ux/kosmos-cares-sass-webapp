-- CreateTable
CREATE TABLE "public"."Organization" (
    "organization_id" TEXT NOT NULL,
    "organization_name" TEXT NOT NULL,
    "subdomain" TEXT NOT NULL,
    "company_address" TEXT,
    "contact_person" TEXT,
    "contact_email" TEXT,
    "industry_type" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("organization_id")
);

-- CreateTable
CREATE TABLE "public"."User" (
    "user_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "public"."Search" (
    "search_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "role_title" TEXT NOT NULL,
    "job_slug" TEXT NOT NULL,
    "full_url" TEXT NOT NULL,
    "subscription_id" TEXT,
    "status" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Search_pkey" PRIMARY KEY ("search_id")
);

-- CreateTable
CREATE TABLE "public"."Subscription" (
    "subscription_id" TEXT NOT NULL,
    "search_id" TEXT NOT NULL,
    "plan_type" TEXT NOT NULL,
    "billing_cycle" TEXT NOT NULL,
    "price" DECIMAL(65,30) NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Subscription_pkey" PRIMARY KEY ("subscription_id")
);

-- CreateTable
CREATE TABLE "public"."JobPosting" (
    "posting_id" TEXT NOT NULL,
    "search_id" TEXT NOT NULL,
    "job_description" TEXT NOT NULL,
    "requirements" TEXT,
    "location" TEXT,
    "posted_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobPosting_pkey" PRIMARY KEY ("posting_id")
);

-- CreateTable
CREATE TABLE "public"."Application" (
    "application_id" TEXT NOT NULL,
    "posting_id" TEXT NOT NULL,
    "candidate_name" TEXT NOT NULL,
    "candidate_email" TEXT NOT NULL,
    "resume_url" TEXT NOT NULL,
    "status" TEXT,
    "applied_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("application_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Organization_subdomain_key" ON "public"."Organization"("subdomain");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "public"."User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Search_job_slug_key" ON "public"."Search"("job_slug");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_search_id_key" ON "public"."Subscription"("search_id");

-- AddForeignKey
ALTER TABLE "public"."User" ADD CONSTRAINT "User_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."Organization"("organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Search" ADD CONSTRAINT "Search_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."Organization"("organization_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Subscription" ADD CONSTRAINT "Subscription_search_id_fkey" FOREIGN KEY ("search_id") REFERENCES "public"."Search"("search_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."JobPosting" ADD CONSTRAINT "JobPosting_search_id_fkey" FOREIGN KEY ("search_id") REFERENCES "public"."Search"("search_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Application" ADD CONSTRAINT "Application_posting_id_fkey" FOREIGN KEY ("posting_id") REFERENCES "public"."JobPosting"("posting_id") ON DELETE CASCADE ON UPDATE CASCADE;

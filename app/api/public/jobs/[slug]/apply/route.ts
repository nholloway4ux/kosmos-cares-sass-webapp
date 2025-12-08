import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mailer";
import { uploadBufferToS3, getPublicUrl } from "@/lib/s3";
import { v4 as uuidv4 } from "uuid";

/**
 * POST /api/public/jobs/[slug]/apply
 *
 * Accepts multipart/form-data with fields: name, email, phone, resume (file).
 * Validates phone + resume presence, validates resume type (.pdf or .docx),
 * uploads resume to S3, persists Application in DB, and sends an application email.
 */
export async function POST(req: NextRequest, context: { params?: unknown }) {
  const rawParams = context?.params;
  const resolved = await Promise.resolve(rawParams);
  const params = resolved as { slug?: string } | undefined;
  const slug = params?.slug;

  if (!slug) {
    return NextResponse.json({ error: "Missing slug" }, { status: 400 });
  }

  const job = await prisma.job.findUnique({
    where: { slug },
    include: { organization: true },
  });
  if (!job || job.status !== "PUBLISHED") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const form = await req.formData();
  const name = form.get("name")?.toString() ?? "";
  const email = form.get("email")?.toString() ?? "";
  const phone = form.get("phone")?.toString() ?? "";
  const resume = form.get("resume") as File | null;

  // Validate required fields
  if (!name || !email) {
    return NextResponse.json(
      { error: "Missing required fields: name and email" },
      { status: 400 }
    );
  }

  if (!phone) {
    return NextResponse.json(
      { error: "Phone number is required" },
      { status: 400 }
    );
  }

  if (!resume) {
    return NextResponse.json(
      { error: "Resume file is required (.pdf or .docx)" },
      { status: 400 }
    );
  }

  // Validate file type & extension
  const allowedMime = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ];
  const filename =
    typeof (resume as File).name === "string" ? (resume as File).name : "";
  const lower = filename.toLowerCase();
  const allowedExt = [".pdf", ".docx"];
  const hasAllowedExt = allowedExt.some((ext) => lower.endsWith(ext));
  const mime = resume.type || "";

  if (!hasAllowedExt && !allowedMime.includes(mime)) {
    return NextResponse.json(
      { error: "Resume must be a .pdf or .docx file" },
      { status: 400 }
    );
  }

  // Upload resume to S3
  let resumeUrl = "";
  try {
    if (typeof resume.arrayBuffer === "function") {
      const buffer = Buffer.from(await resume.arrayBuffer());
      const safeName = filename
        ? filename.replace(/[^a-zA-Z0-9.\-_]/g, "_")
        : "resume";
      const key = `applications/${job.id}/${uuidv4()}-${safeName}`;

      await uploadBufferToS3({
        buffer,
        key,
        contentType: mime || "application/octet-stream",
      });

      const publicUrl = getPublicUrl(key);
      resumeUrl = publicUrl ?? "";
    } else {
      console.error("Resume does not support arrayBuffer()");
      return NextResponse.json(
        { error: "Invalid resume file" },
        { status: 400 }
      );
    }
  } catch (err) {
    console.error("Resume upload failed:", err);
    return NextResponse.json(
      { error: "Failed to upload resume. Check S3 configuration." },
      { status: 500 }
    );
  }

  // Persist application
  let application;
  try {
    application = await prisma.application.create({
      data: {
        jobId: job.id,
        name,
        email,
        resumeUrl: resumeUrl,
      },
    });
  } catch (err) {
    console.error("Failed to persist application:", err);
    return NextResponse.json(
      { error: "Failed to save application" },
      { status: 500 }
    );
  }

  // Prepare email
  const html = `
    <p>New application for job: <strong>${job.title}</strong></p>
    <p><strong>Name:</strong> ${name}</p>
    <p><strong>Email:</strong> ${email}</p>
    <p><strong>Phone:</strong> ${phone}</p>
    ${
      resumeUrl
        ? `<p><strong>Resume:</strong> <a href="${resumeUrl}">Download resume</a></p>`
        : ""
    }
    <p>Application ID: ${application.id}</p>
  `;

  const toEmail =
    job.recruiterEmail ||
    process.env.SMTP_FROM ||
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL ||
    "no-reply@localhost";

  try {
    await sendEmail({
      to: toEmail,
      subject: `Application: ${job.title}`,
      html,
    });
  } catch (err) {
    console.error("Failed to send application email:", err);
    // Email failure shouldn't delete application—return success with warning
    return NextResponse.json(
      {
        ok: true,
        applicationId: application.id,
        warning: "Failed to send email",
      },
      { status: 200 }
    );
  }

  return NextResponse.json(
    { ok: true, applicationId: application.id },
    { status: 200 }
  );
}

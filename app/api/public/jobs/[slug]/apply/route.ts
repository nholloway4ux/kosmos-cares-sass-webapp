import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mailer";

type ParamsMaybe = { slug: string } | undefined;

/**
 * POST /api/public/jobs/[slug]/apply
 *
 * Accepts multipart/form-data with fields: name, email, phone, resume (file).
 * Sends an application email to job.recruiterEmail (or fallbacks).
 */
export async function POST(req: NextRequest, context: { params?: unknown }) {
  // Normalize context.params which sometimes is a Promise in Next's types during build.
  // Use unknown and Promise.resolve to avoid 'any' and to be robust to both shapes.
  const rawParams = context?.params;
  const resolved = await Promise.resolve(rawParams);
  const params = (resolved as ParamsMaybe) ?? undefined;
  const slug = params?.slug;

  if (!slug) {
    return NextResponse.json({ error: "Missing slug" }, { status: 400 });
  }

  // find job and include organization so we can get fallback email if needed
  const job = await prisma.job.findUnique({
    where: { slug },
    include: { organization: true },
  });
  if (!job || job.status !== "PUBLISHED") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // parse form data (expecting multipart/form-data)
  const form = await req.formData();
  const name = form.get("name")?.toString() ?? "";
  const email = form.get("email")?.toString() ?? "";
  const phone = form.get("phone")?.toString() ?? "";
  const resume = form.get("resume") as File | null;

  // prepare attachments if resume present
  const attachments: Array<{ filename: string; content: Buffer | string }> = [];
  if (resume && typeof resume.arrayBuffer === "function") {
    const buffer = Buffer.from(await resume.arrayBuffer());

    // safely read filename from File
    const filename =
      typeof (resume as File).name === "string" &&
      (resume as File).name.length > 0
        ? (resume as File).name
        : "resume";

    attachments.push({ filename, content: buffer });
  }

  const html = `
    <p>New application for job: <strong>${job.title}</strong></p>
    <p><strong>Name:</strong> ${name}</p>
    <p><strong>Email:</strong> ${email}</p>
    <p><strong>Phone:</strong> ${phone}</p>
  `;

  // choose recipient: per-job recruiterEmail -> fallback to env SMTP_FROM -> support -> no-reply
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
      attachments,
    });
  } catch (err) {
    console.error("Failed to send application email:", err);
    // don't reveal internal error to client
    return NextResponse.json(
      { error: "Failed to send application" },
      { status: 500 }
    );
  }

  // Important: do NOT persist candidate data unless you intend to store applications
  return NextResponse.json({ ok: true });
}

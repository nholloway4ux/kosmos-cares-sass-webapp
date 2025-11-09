import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mailer";

export async function POST(req: Request, { params }: { params: { slug: string } }) {
  const { slug } = params;
  // find job and recruiter email
  const job = await prisma.job.findUnique({ where: { slug } });
  if (!job || job.status !== "PUBLISHED") return NextResponse.json({ error: "Not found" }, { status: 404 });

  // parse form data (expecting multipart/form-data)
  const form = await req.formData();
  const name = form.get("name")?.toString() ?? "";
  const email = form.get("email")?.toString() ?? "";
  const phone = form.get("phone")?.toString() ?? "";
  const resume = form.get("resume") as File | null;

  // send email with attachment to recruiterEmail
  const attachments = [];
  if (resume && typeof resume.arrayBuffer === "function") {
    const buffer = Buffer.from(await resume.arrayBuffer());
    attachments.push({ filename: (resume as any).name || "resume", content: buffer });
  }

  const html = `
    <p>New application for job: <strong>${job.title}</strong></p>
    <p><strong>Name:</strong> ${name}</p>
    <p><strong>Email:</strong> ${email}</p>
    <p><strong>Phone:</strong> ${phone}</p>
  `;

  await sendEmail({
    to: job.recruiterEmail,
    subject: `Application: ${job.title}`,
    html,
    attachments,
  });

  // Important: do NOT persist candidate data
  return NextResponse.json({ ok: true });
}
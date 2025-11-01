import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT ?? 587),
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendResetEmail(to: string, resetUrl: string) {
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM ?? "no-reply@example.com",
    to,
    subject: "Password reset",
    text: `Reset your password: ${resetUrl}`,
    html: `<p>Click to reset your password: <a href="${resetUrl}">${resetUrl}</a></p>`,
  });
  return info;
}
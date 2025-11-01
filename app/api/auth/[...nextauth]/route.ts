import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
// Update the import path if '@/lib/prisma' does not exist
import { prisma } from "../../../../lib/prisma";
import bcrypt from "bcryptjs";
const handler = NextAuth({
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
        captchaToken: { label: "Captcha Token", type: "text" },
      },
      async authorize(credentials) {
        // verify captcha
        const token = credentials?.captchaToken;
        if (!token) return null;

        const verifyRes = await fetch(
          "https://challenges.cloudflare.com/turnstile/v0/siteverify",
          {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              secret: process.env.TURNSTILE_SECRET ?? "",
              response: token,
            }),
          }
        );

        const verifyData = await verifyRes.json();
        if (!verifyData?.success) return null;

        if (!credentials?.email || !credentials.password) return null;

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });

        if (!user) return null;

        const isValid = await bcrypt.compare(
          credentials.password,
          user.password_hash
        );

        if (!isValid) return null;

        return { id: user.user_id, email: user.email, role: user.role };
      },
    }),
  ],
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET,
});

export { handler as GET, handler as POST };

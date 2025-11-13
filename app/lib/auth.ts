import type { NextAuthOptions, User as NextAuthUser } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      name: "Email & Password",
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
        });
        if (!user) return null;
        const ok = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );
        if (!ok) return null;
        return {
          id: user.id,
          email: user.email,
          role: user.role,
          organizationId: user.organizationId,
        } as unknown as NextAuthUser;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // Avoid `any` by narrowing user to a minimal shape
        type MinimalUser = {
          id?: string;
          role?: string;
          organizationId?: string;
        };
        const u = user as unknown as MinimalUser;
        token.id = u.id;
        token.role = u.role;
        token.organizationId = u.organizationId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        // Avoid `any` by narrowing session.user to a minimal shape
        type MinimalUser = {
          id?: string;
          role?: string;
          organizationId?: string;
        };
        const su = session.user as unknown as MinimalUser;
        su.id = token.id as string | undefined;
        su.role = token.role as string | undefined;
        su.organizationId = token.organizationId as string | undefined;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
  pages: { signIn: "/login" },
};

const JWT_SECRET = process.env.JWT_SECRET!;

export interface TokenPayload {
  userId: string;
  organizationId: string;
  email?: string;
  role?: string;
  // any other metadata you want in the token
}

export function generateToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "24h" });
}

// provide signToken as an alias for backward compatibility
export function signToken(payload: TokenPayload): string {
  return generateToken(payload);
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as TokenPayload;
  } catch {
    return null;
  }
}

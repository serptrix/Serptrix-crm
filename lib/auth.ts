import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { z } from "zod";
import { authSecret } from "./auth-secret";
import { TOO_MANY_ATTEMPTS } from "./constants";
import { clearLoginAttempt, startLoginAttempt } from "./login-limit";
import { prisma } from "./prisma";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const NO_USER_HASH = bcrypt.hashSync("no such user", 10);

export const authOptions: NextAuthOptions = {
  secret: authSecret(),
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: { email: { label: "Email", type: "email" }, password: { label: "Password", type: "password" } },
      async authorize(raw, req) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;
        const email = parsed.data.email.toLowerCase();
        const ip = String(req.headers?.["x-forwarded-for"] ?? "").split(",")[0].trim() || "unknown";
        const attempt = await startLoginAttempt(email, ip);
        if (!attempt) throw new Error(TOO_MANY_ATTEMPTS);
        const user = await prisma.user.findUnique({ where: { email } });
        // Compare even when there is no such user, so response time doesn't reveal which emails exist
        const ok = await bcrypt.compare(parsed.data.password, user?.passwordHash ?? NO_USER_HASH);
        if (!ok || !user || !user.active || user.deletedAt) return null;
        await clearLoginAttempt(attempt);
        await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
        await prisma.auditLog.create({
          data: { userId: user.id, action: "LOGIN", entity: "User", entityId: user.id, summary: `${user.name} signed in` },
        });
        return { id: user.id, name: user.name, email: user.email, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as unknown as { role: Role }).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as Role;
      }
      return session;
    },
  },
};

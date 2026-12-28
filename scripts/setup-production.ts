/*
 * Runs before `next build` on Vercel. On production deployments it applies pending migrations and, the first
 * time only, creates the default settings and the first admin from ADMIN_EMAIL and ADMIN_PASSWORD.
 * It never changes or deletes existing records. Preview deployments skip it.
 */
import { execFileSync } from "child_process";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { directDatabaseUrl } from "../lib/database-url";
import { CURRENCIES, LOST_REASONS, SERVICES, SOURCES, STAGES } from "../prisma/defaults";

const DEMO_PASSWORD = "Serptrix@123";

const adminSchema = z.object({
  email: z.string({ required_error: "ADMIN_EMAIL is missing." }).trim().toLowerCase().email("ADMIN_EMAIL is not a valid email address."),
  password: z
    .string({ required_error: "ADMIN_PASSWORD is missing." })
    .min(10, "ADMIN_PASSWORD needs at least 10 characters.")
    .refine((p) => p !== DEMO_PASSWORD, "ADMIN_PASSWORD can't be the demo password. Choose a new one."),
});

class SetupError extends Error {}

async function main() {
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
    console.log("Setup: not a production deployment, leaving the database alone.");
    return;
  }

  const url = directDatabaseUrl();
  if (!url) throw new SetupError("DATABASE_URL is missing or is not a postgresql:// connection string.");

  console.log("Setup: applying migrations…");
  execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", env: { ...process.env, DATABASE_URL: url } });

  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    if ((await prisma.pipelineStage.count()) === 0) {
      await prisma.$transaction([
        prisma.currency.createMany({ data: CURRENCIES, skipDuplicates: true }),
        prisma.companyProfile.createMany({ data: [{ id: 1, website: "www.serptrix.com" }], skipDuplicates: true }),
        prisma.leadSource.createMany({ data: SOURCES.map((name, order) => ({ name, order })), skipDuplicates: true }),
        prisma.service.createMany({ data: SERVICES.map((s, order) => ({ name: s.name, description: s.desc, defaultPrice: s.price, order })), skipDuplicates: true }),
        prisma.lostReason.createMany({ data: LOST_REASONS.map((name, order) => ({ name, order })), skipDuplicates: true }),
        prisma.pipelineStage.createMany({ data: STAGES.map((s, order) => ({ ...s, order })) }),
      ]);
      console.log("Setup: default settings created.");
    }

    if ((await prisma.user.count()) === 0) {
      const admin = adminSchema.safeParse({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
      if (!admin.success) throw new SetupError(admin.error.issues.map((i) => i.message).join(" "));
      await prisma.user.create({
        data: { name: "Admin", email: admin.data.email, role: "ADMIN", passwordHash: await bcrypt.hash(admin.data.password, 10) },
      });
      console.log("Setup: first admin created.");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  // Only our own messages are printed in full: other errors could carry connection details into the build log.
  console.error(`Setup failed: ${e instanceof SetupError ? e.message : `${e?.name ?? "Error"} ${e?.errorCode ?? e?.code ?? ""}`.trim()}`);
  process.exit(1);
});

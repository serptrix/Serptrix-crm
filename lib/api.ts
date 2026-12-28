import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { Prisma } from "@prisma/client";
import { getCurrentUser, type CurrentUser } from "./session";
import { canAccess, canDo, canWrite, type Action, type Module } from "./rbac";

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string[]>) {
    super(message);
  }
}

export const forbidden = (msg = "You don't have permission to do that.") => new ApiError(403, msg);
export const notFound = (what = "Record") => new ApiError(404, `${what} not found.`);
export const badRequest = (msg: string) => new ApiError(400, msg);

type Ctx = { user: CurrentUser; req: NextRequest; params: Record<string, string> };

type Options = {
  module?: Module;
  /** require write access to the module (Project Managers are read-only in some modules) */
  write?: boolean;
  action?: Action;
};

/**
 * Wraps a route handler with authentication, role checks and consistent error handling.
 * Every API route in the app goes through this.
 */
export function route(opts: Options, fn: (ctx: Ctx) => Promise<unknown>) {
  return async (req: NextRequest, context: { params: Promise<Record<string, string>> }) => {
    try {
      const user = await getCurrentUser();
      if (!user) throw new ApiError(401, "Please sign in again.");
      if (opts.module && !canAccess(user.role, opts.module)) throw forbidden();
      if (opts.write && opts.module && !canWrite(user.role, opts.module)) throw forbidden();
      if (opts.action && !canDo(user.role, opts.action)) throw forbidden();
      const params = (await context?.params) ?? {};
      const result = await fn({ user, req, params });
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function errorResponse(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message, fields: err.fields }, { status: err.status });
  }
  if (err instanceof ZodError) {
    const fields = err.flatten().fieldErrors as Record<string, string[]>;
    const first = Object.entries(fields)[0];
    return NextResponse.json(
      { error: first ? `${first[0]}: ${first[1]?.[0]}` : "Please check the form.", fields },
      { status: 422 },
    );
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025") return NextResponse.json({ error: "Record not found." }, { status: 404 });
    if (err.code === "P2002") return NextResponse.json({ error: "That value is already in use." }, { status: 409 });
    if (err.code === "P2003") return NextResponse.json({ error: "This record is linked to other records." }, { status: 409 });
  }
  console.error(err);
  return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
}

export async function body<S extends ZodTypeAny>(req: NextRequest, schema: S): Promise<z.infer<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw badRequest("Invalid request body.");
  }
  return schema.parse(json);
}

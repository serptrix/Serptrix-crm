import { withAuth } from "next-auth/middleware";

export default withAuth({ pages: { signIn: "/login" } });

export const config = {
  // Everything except the login page, NextAuth endpoints and static assets requires a session.
  matcher: ["/((?!login|api/auth|_next/static|_next/image|favicon.ico|brand).*)"],
};

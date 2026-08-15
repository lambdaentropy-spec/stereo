import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import { PrismaAdapter } from "@auth/prisma-adapter";

import { prisma } from "@/lib/prisma";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers: [GitHub],
  // Database sessions: the adapter is already here, and it keeps sessions
  // revocable rather than living entirely in a cookie.
  session: { strategy: "database" },
  pages: { signIn: "/signin" },
});

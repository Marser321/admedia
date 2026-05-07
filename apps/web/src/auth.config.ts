import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const u = user as { role?: string; locationId?: string };
        token.role = u.role;
        token.locationId = u.locationId;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        session.user.id = token.sub as string;
        session.user.role = token.role as "internal" | "client";
        session.user.locationId = token.locationId as string;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;

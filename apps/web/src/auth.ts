import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";
import { encryptSecret } from "@/lib/crypto";

type GhlOAuthProvider = {
  token?: { url?: string };
  callbackUrl: string;
};

type GhlTokenRequest = {
  params: { code?: unknown };
  provider: GhlOAuthProvider;
};

type GhlUserInfoRequest = {
  tokens: GhlOAuthTokens;
  provider: GhlOAuthProvider;
};

type GhlOAuthTokens = {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_in?: unknown;
  scope?: unknown;
  locationId?: unknown;
};

type GhlLocationProfile = {
  location?: {
    id?: unknown;
    name?: unknown;
    email?: unknown;
  };
};

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: DrizzleAdapter(db),
  providers: [
    Credentials({
      name: "Interno",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const user = await db.query.users.findFirst({
          where: eq(users.email, credentials.email as string),
        });

        if (!user || !user.hashedPassword) return null;

        const isValid = await bcrypt.compare(
          credentials.password as string,
          user.hashedPassword
        );

        if (!isValid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          locationId: user.locationId ?? undefined,
        };
      },
    }),
    {
      id: "ghl",
      name: "GoHighLevel",
      type: "oauth",
      authorization: {
        url: "https://marketplace.gohighlevel.com/oauth/chooselocation",
        params: {
          scope: [
            "contacts.readonly", "contacts.write",
            "locations.readonly",
            "calendars.readonly",
            "opportunities.readonly", "opportunities.write",
            "workflows.readonly",
            "users.readonly",
          ].join(" "),
          response_type: "code",
        },
      },
      token: {
        url: "https://services.leadconnectorhq.com/oauth/token",
        async request({ params, provider }: GhlTokenRequest) {
          const tokenUrl = provider.token?.url;
          const code = asString(params.code);
          if (!tokenUrl || !code) {
            throw new Error("OAuth GHL token request incompleta");
          }

          const res = await fetch(tokenUrl, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              client_id: process.env.GHL_CLIENT_ID!,
              client_secret: process.env.GHL_CLIENT_SECRET!,
              grant_type: "authorization_code",
              code,
              user_type: "Location",
              redirect_uri: provider.callbackUrl,
            }),
          });
          const tokens = await res.json();
          return { tokens };
        },
      },
      userinfo: {
        url: "https://services.leadconnectorhq.com/locations/{locationId}",
        async request({ tokens }: GhlUserInfoRequest) {
          const locationId = asString(tokens.locationId);
          if (!locationId) {
            throw new Error("OAuth GHL userinfo sin locationId");
          }

          const res = await fetch(`https://services.leadconnectorhq.com/locations/${locationId}`, {
            headers: {
              Authorization: `Bearer ${asString(tokens.access_token) ?? ""}`,
              Version: "2021-07-28",
            },
          });
          return await res.json();
        },
      },
      profile(profile: GhlLocationProfile, tokens: GhlOAuthTokens) {
        const location = profile.location;
        const locationId = asString(location?.id);
        const accessToken = asString(tokens.access_token);

        if (!locationId || !accessToken) {
          throw new Error("Perfil OAuth GHL incompleto");
        }

        const refreshToken = asString(tokens.refresh_token);
        const expiresIn = asNumber(tokens.expires_in);

        return {
          id: locationId,
          name: asString(location?.name) ?? "GoHighLevel",
          email: asString(location?.email) ?? `${locationId}@ghl.local`,
          role: "client",
          locationId,
          ghlAccessToken: encryptSecret(accessToken),
          ghlRefreshToken: refreshToken ? encryptSecret(refreshToken) : null,
          ghlExpiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
          ghlScopes: asString(tokens.scope) ?? null,
        };
      },
    },
  ],
  events: {
    async signIn({ user }) {
      const { logSecurityEvent } = await import("@/lib/security-audit");
      await logSecurityEvent({
        type: "login_success",
        userId: user.id,
        locationId: user.locationId,
      });
    },
    async signOut(message) {
      if ("token" in message && message.token?.sub) {
        const { logSecurityEvent } = await import("@/lib/security-audit");
        await logSecurityEvent({
          type: "logout",
          userId: message.token.sub,
          locationId: asString(message.token.locationId),
        });
      }
    },
  },
});

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      role: "internal" | "client";
      locationId?: string;
    };
  }

  interface User {
    role?: "internal" | "client";
    locationId?: string;
  }
}

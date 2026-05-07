# PHASE 23 — Security Hardening (Tokens, OAuth real, Scopes)

> **Estado**: ✅ closed (Seguridad institucional implementada y validada)
> **Predecesoras**: PHASE-16 (multi-tenant tests verdes)
> **Owner sugerido**: L2/L3 — encryption + OAuth requieren cuidado
> **Decisiones referenciadas**: D-08 (multi-tenant), D-AUD (clientes en autoservicio)

---

## 🎯 Contexto

Hoy:
- `users.hashedPassword` ✅ con bcrypt
- `users.ghlAccessToken` y `ghlRefreshToken` se guardan **en plain text** en SQLite
- El provider OAuth `ghl` en `auth.ts:45-65` tiene URLs ficticias ("Endpoint ficticio para ilustrar")
- Las skills declaran `requiredScopes` pero `executeSkill()` NO valida contra los scopes del token

Esto es bloqueante para onboardear clientes reales. Esta fase entrega: encryption at rest, OAuth real GHL, refresh token rotation, scope validation runtime.

---

## 📋 Microtareas

### T-23.1 [L2] — Helper `lib/crypto.ts` para AES-256-GCM

**Archivo nuevo**: `apps/web/src/lib/crypto.ts`

```ts
import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  scryptSync,
} from "node:crypto";

const ALGO = "aes-256-gcm";
const KEY_LEN = 32;
const IV_LEN = 12;
const SALT_LEN = 16;

function deriveKey(password: string, salt: Buffer): Buffer {
  return scryptSync(password, salt, KEY_LEN);
}

export function encryptSecret(plaintext: string): string {
  const masterKey = process.env.SECRETS_ENCRYPTION_KEY;
  if (!masterKey || masterKey.length < 16) {
    throw new Error("SECRETS_ENCRYPTION_KEY no configurado o muy corto (>=16 chars)");
  }
  const salt = randomBytes(SALT_LEN);
  const iv = randomBytes(IV_LEN);
  const key = deriveKey(masterKey, salt);
  const cipher = createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: salt:iv:tag:ciphertext (todo base64)
  return [salt, iv, tag, encrypted].map((b) => b.toString("base64")).join(":");
}

export function decryptSecret(payload: string): string {
  const masterKey = process.env.SECRETS_ENCRYPTION_KEY;
  if (!masterKey) throw new Error("SECRETS_ENCRYPTION_KEY no configurado");
  const parts = payload.split(":");
  if (parts.length !== 4) throw new Error("Payload con formato inválido");
  const [salt, iv, tag, ciphertext] = parts.map((p) => Buffer.from(p, "base64"));
  const key = deriveKey(masterKey, salt);
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}
```

**Tests**: `apps/web/src/lib/__tests__/crypto.test.ts` — encrypt/decrypt roundtrip, error si falta key, error si payload corrupto.

**Acceptance**:
- 100% roundtrip para 100 strings random.
- Error claro si `SECRETS_ENCRYPTION_KEY` falta.
- Output cambia en cada encrypt (salt + iv random).

---

### T-23.2 [L2] — Migración: encriptar tokens existentes

**Archivo nuevo**: `apps/web/src/lib/db/migrations/encrypt-tokens.ts`

Script one-shot que:
1. Lee todos los users.
2. Para cada uno: si `ghlAccessToken` o `ghlRefreshToken` no tiene formato encrypted (no contiene `:`), encripta y guarda.
3. Idempotente (re-correr no hace nada si todo ya está encriptado).

**Helpers en `auth.ts`** (envoltorios):
```ts
import { encryptSecret, decryptSecret } from "@/lib/crypto";

// En el callback authorize/profile que asigna tokens:
const encryptedToken = encryptSecret(rawAccessToken);
// Guardar `encryptedToken` en DB

// En lectura (core-bridge.ts):
const tokenForApi = decryptSecret(userRecord.ghlAccessToken);
```

**Acceptance**:
- `npx tsx scripts/migrate-encrypt-tokens.ts` corre sin errores.
- DB inspeccionada con sqlite browser: tokens en formato `base64:base64:base64:base64`.
- Login + chat sigue funcionando (decrypt en runtime).

---

### T-23.3 [L3] — GHL OAuth real (provider completo)

**Archivos a editar**: `apps/web/src/auth.ts`, `apps/web/src/auth.config.ts`

**Reemplazar el provider stub** con configuración real:

```ts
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
    async request({ params, provider }) {
      const res = await fetch(provider.token!.url as string, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.GHL_CLIENT_ID!,
          client_secret: process.env.GHL_CLIENT_SECRET!,
          grant_type: "authorization_code",
          code: params.code as string,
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
    async request({ tokens, provider }) {
      const locationId = (tokens as any).locationId;
      const res = await fetch(`https://services.leadconnectorhq.com/locations/${locationId}`, {
        headers: {
          Authorization: `Bearer ${tokens.access_token}`,
          Version: "2021-07-28",
        },
      });
      return await res.json();
    },
  },
  profile(profile: any, tokens: any) {
    return {
      id: profile.location.id,
      name: profile.location.name,
      email: profile.location.email,
      role: "client" as const,
      locationId: profile.location.id,
      ghlAccessToken: encryptSecret(tokens.access_token),
      ghlRefreshToken: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : null,
      ghlExpiresAt: tokens.expires_in ? Date.now() + tokens.expires_in * 1000 : null,
    };
  },
},
```

**Variables nuevas requeridas** en `.env.example`:
```
GHL_CLIENT_ID=your-marketplace-app-client-id
GHL_CLIENT_SECRET=your-marketplace-app-client-secret
SECRETS_ENCRYPTION_KEY=generate-with-openssl-rand-hex-32
```

**Acceptance**:
- Click "Login con GoHighLevel" en /login redirige a GHL real.
- User aprueba → callback funciona → user creado en DB con tokens encriptados.
- Multi-tenant: cliente solo ve su locationId tras login OAuth.

---

### T-23.4 [L2] — Refresh token rotation

**Archivo nuevo**: `apps/web/src/lib/ghl-token-manager.ts`

```ts
import { encryptSecret, decryptSecret } from "./crypto";

export async function getValidGhlAccessToken(userId: string): Promise<string | null> {
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user?.ghlAccessToken) return null;

  // Si expira en < 5 min, refresh
  if (user.ghlExpiresAt && user.ghlExpiresAt < Date.now() + 5 * 60_000) {
    if (!user.ghlRefreshToken) return null; // no podemos refresh

    const refreshToken = decryptSecret(user.ghlRefreshToken);
    const res = await fetch("https://services.leadconnectorhq.com/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GHL_CLIENT_ID!,
        client_secret: process.env.GHL_CLIENT_SECRET!,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    });

    if (!res.ok) {
      // Token revocado / inválido — borrar de DB para forzar re-auth
      await db.update(users).set({
        ghlAccessToken: null,
        ghlRefreshToken: null,
        ghlExpiresAt: null,
      }).where(eq(users.id, userId));
      return null;
    }

    const tokens = await res.json();
    await db.update(users).set({
      ghlAccessToken: encryptSecret(tokens.access_token),
      ghlRefreshToken: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : user.ghlRefreshToken,
      ghlExpiresAt: Date.now() + tokens.expires_in * 1000,
    }).where(eq(users.id, userId));

    return tokens.access_token;
  }

  return decryptSecret(user.ghlAccessToken);
}
```

**Integrar en `core-bridge.ts`**: reemplazar lectura directa de `ghlAccessToken` por llamada a `getValidGhlAccessToken(session.userId)`.

**Acceptance**:
- Token cerca de expirar → se refresca automáticamente.
- Refresh fallido (revocado) → user re-autenticado en próximo login.
- Tests con mock fetch verifican ambos flujos.

---

### T-23.5 [L2] — Scope validation en runtime

**Archivo a editar**: `packages/core/src/skills/registry.ts:83-126` (función `executeSkill`)

```ts
export async function executeSkill(args: { ... }): Promise<SkillResult> {
  // ... checks existentes ...

  // Scope check (D-08 + AGENTS.md §7)
  if (skill.requiredScopes.length > 0) {
    const sessionScopes = ctx.scopes ?? [];
    const missing = skill.requiredScopes.filter((s) => !sessionScopes.includes(s));
    if (missing.length > 0) {
      return {
        ok: false,
        error: `Scopes faltantes: ${missing.join(", ")}. Re-autenticá con permisos ampliados.`,
      };
    }
  }

  // ... rest ...
}
```

**Propagar scopes desde session**: en `core-bridge.ts`, parsear scopes del access token (si está en JWT) o del DB record y pasarlos a `SessionContext`.

**Acceptance**:
- Skill que requiere scope `workflows.write` falla con error claro si user no lo tiene.
- Test unitario: skill con scope, ctx sin scope → error 403-style con mensaje claro.

---

### T-23.6 [L1] — Audit log de eventos de seguridad

**Archivo nuevo en schema**: `apps/web/src/lib/db/schema.ts`

```ts
export const securityEvents = sqliteTable("security_event", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").$type<
    "login_success" | "login_fail" | "logout" |
    "token_refresh" | "token_revoked" |
    "scope_denied" | "cross_tenant_attempt" |
    "password_change" | "oauth_grant"
  >().notNull(),
  userId: text("user_id").references(() => users.id),
  locationId: text("location_id"),
  ip: text("ip"),
  userAgent: text("user_agent"),
  metadata: text("metadata"), // JSON con detalles específicos
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});
```

**Helper** `apps/web/src/lib/security-audit.ts`:
```ts
export async function logSecurityEvent(event: {
  type: SecurityEventType;
  userId?: string;
  locationId?: string;
  req?: Request;
  metadata?: Record<string, unknown>;
}) {
  // ip + userAgent del Request si está disponible
  await db.insert(securityEvents).values({...});
}
```

**Inyectar en**:
- `auth.ts` callback `signIn` → `login_success` o `login_fail`
- Middleware → `cross_tenant_attempt` cuando role=client intenta admin
- `executeSkill` cuando devuelve error de scope → `scope_denied`
- Token manager refresh → `token_refresh` o `token_revoked`

**UI**: nueva página `/admin/security` lista eventos con filtros (igual que action-logs page).

**Acceptance**:
- 8 tipos de eventos persisten correctamente.
- Vista admin muestra timeline.
- Multi-tenant: clients no pueden leer security_events de otros locationIds (SQL filter).

---

## 📦 Definition of Done

- [ ] `lib/crypto.ts` con tests passing
- [ ] Migración tokens encriptados aplicada
- [ ] OAuth real GHL funcional (login con GHL marketplace)
- [ ] Refresh token rotation operativo
- [ ] Scope validation en `executeSkill`
- [ ] Audit log persistiendo 8+ tipos de eventos
- [ ] Vista `/admin/security` con timeline
- [ ] `SECRETS_ENCRYPTION_KEY` en `.env.example` con instrucciones de generar (`openssl rand -hex 32`)

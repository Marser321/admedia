# PHASE 22 — Operational Hardening (CI/CD + Monitoring + Backups)

> **Estado**: ✅ closed (Infraestructura robusta y monitoreada)
> **Predecesoras**: PHASE-16 (tests verdes) recomendable
> **Owner sugerido**: L1 mostly (YAML + scripts) + L2 para integraciones

---

## 🎯 Contexto

Hoy todo deploy es manual. No hay CI que valide PRs antes de merge. No hay backups automáticos. No hay alertas cuando algo se rompe en prod. Para llegar a producción con clientes externos esto es bloqueante.

Esta fase entrega: CI/CD funcional, health checks, monitoring básico, y backups de la DB.

---

## 📋 Microtareas

### T-22.1 [L1] — CI workflow básico

**Archivo nuevo**: `.github/workflows/ci.yml`

```yaml
name: CI
on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

jobs:
  validate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: "npm"
      - run: npm ci
      - run: npm run typecheck
      - run: npm test
      - run: npm run validate:visual
```

**Acceptance**:
- PR a main dispara el workflow.
- 3 jobs: typecheck, test, validate:visual.
- Build falla si alguno rompe.

---

### T-22.2 [L1] — Workflow para smoke test diario

**Archivo nuevo**: `.github/workflows/smoke.yml`

```yaml
name: Smoke Test (daily GHL ping)
on:
  schedule:
    - cron: "0 6 * * *"  # 6am UTC daily
  workflow_dispatch:

jobs:
  smoke:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: "20" }
      - run: npm ci
      - run: npm run smoke --workspace=@inteligencia/core
        env:
          GHL_API_KEY: ${{ secrets.GHL_API_KEY }}
          GHL_LOCATION_ID: ${{ secrets.GHL_LOCATION_ID }}
      - name: Notify on failure
        if: failure()
        uses: rtCamp/action-slack-notify@v2
        env:
          SLACK_WEBHOOK: ${{ secrets.SLACK_WEBHOOK }}
          SLACK_MESSAGE: "🔥 GHL smoke failed — chequear /admin/health"
```

**Acceptance**:
- Cron diario 6am UTC ejecuta `npm run smoke`.
- Falla → Slack notification (si hay webhook configurado).

---

### T-22.3 [L1] — Health check endpoint público

**Archivo nuevo**: `apps/web/src/app/api/health/route.ts`

```ts
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

export async function GET() {
  const checks: Record<string, { ok: boolean; detail?: string }> = {};

  // 1. DB
  try {
    await db.select().from(users).limit(1).all();
    checks.db = { ok: true };
  } catch (err) {
    checks.db = { ok: false, detail: err instanceof Error ? err.message : String(err) };
  }

  // 2. Gemini key configured
  checks.gemini = { ok: Boolean(process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY) };

  // 3. GHL key configured
  checks.ghl = { ok: Boolean(process.env.GHL_API_KEY && process.env.GHL_LOCATION_ID) };

  const allOk = Object.values(checks).every((c) => c.ok);
  return NextResponse.json(
    { status: allOk ? "ok" : "degraded", checks, timestamp: new Date().toISOString() },
    { status: allOk ? 200 : 503 },
  );
}
```

**Acceptance**:
- `curl /api/health` devuelve 200 con checks ok, o 503 si algo falla.
- Endpoint NO requiere auth (es para uptime monitors).

---

### T-22.4 [L1] — Uptime monitoring config

**Archivo nuevo**: `docs/ops/uptime-monitoring.md`

Documento que describe cómo configurar:
- **UptimeRobot** o **BetterStack** apuntando a `/api/health`
- Alerta a Slack/email si el endpoint no responde 200 por 5 min consecutivos
- Status page público (opcional)

**Acceptance**: doc con pasos exactos + screenshots de configuración.

---

### T-22.5 [L1] — Script de backup de SQLite

**Archivo nuevo**: `scripts/backup-sqlite.ts`

```ts
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import path from "node:path";

const DB_PATH = path.resolve(process.cwd(), "apps/web/sqlite.db");
const BACKUP_DIR = path.resolve(process.cwd(), "backups");

if (!existsSync(BACKUP_DIR)) mkdirSync(BACKUP_DIR, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const target = path.join(BACKUP_DIR, `sqlite-${stamp}.db`);
copyFileSync(DB_PATH, target);
console.log(`✅ Backup creado: ${target}`);

// Cleanup: mantener solo últimos 30 backups
import { readdirSync, statSync, unlinkSync } from "node:fs";
const files = readdirSync(BACKUP_DIR)
  .filter((f) => f.startsWith("sqlite-"))
  .map((f) => ({ f, ts: statSync(path.join(BACKUP_DIR, f)).mtime.getTime() }))
  .sort((a, b) => b.ts - a.ts);
files.slice(30).forEach((x) => unlinkSync(path.join(BACKUP_DIR, x.f)));
```

**Cron** (Vercel/Railway/local crontab):
```
0 3 * * * cd /app && npx tsx scripts/backup-sqlite.ts
```

Para Postgres en prod: usar `pg_dump` con upload a S3/Cloudflare R2 (variante en doc).

**Acceptance**:
- Script genera `.db` en `backups/` cada noche.
- Mantiene rolling window de 30 días.
- Variante Postgres documentada.

---

### T-22.6 [L2] — Vercel deployment config

**Archivos nuevos/modificados**:
- `vercel.json` — config Cron + env vars docs
- `apps/web/.env.production.example` — template producción

**vercel.json**:
```json
{
  "crons": [
    { "path": "/api/cron/auto-lesson", "schedule": "*/30 * * * *" },
    { "path": "/api/cron/skill-gap-detection", "schedule": "0 4 * * 1" },
    { "path": "/api/cron/learning-collector", "schedule": "0 5 * * 1" },
    { "path": "/api/cron/learning-proposer", "schedule": "0 6 * * 1" },
    { "path": "/api/cron/daily-briefing", "schedule": "0 8 * * *" }
  ]
}
```

**Acceptance**:
- `vercel --prod` deploy exitoso.
- Crons listados en dashboard de Vercel.
- Health check accesible públicamente post-deploy.

---

### T-22.7 [L2] — Dependabot + audit

**Archivos nuevos**:
- `.github/dependabot.yml`
- Workflow `.github/workflows/audit.yml` que corre `npm audit` semanalmente

**dependabot.yml**:
```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    open-pull-requests-limit: 5
```

**Acceptance**:
- Dependabot abre PRs automáticos por updates de seguridad.
- Workflow audit corre y falla en vulnerabilidades CRÍTICAS.

---

## 📦 Definition of Done

- [ ] CI workflow verde en cada PR
- [ ] Smoke test daily corriendo en CI
- [ ] `/api/health` responde 200 en prod
- [ ] Uptime monitor configurado y enviando alertas a Slack
- [ ] Backup script corriendo en cron (30-day rolling window)
- [ ] Vercel deployment con crons configurados
- [ ] Dependabot abriendo PRs semanales

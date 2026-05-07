# Navigation QA - 2026-05-06

## Scope

Sprint 4 / T-PUL-14. Validacion funcional navegada de pantallas principales con servidor local `npm run dev:web`.

No se instalaron dependencias. El plugin/browser tool no estuvo callable en este turno y Playwright no esta instalado en el workspace, asi que la pasada se hizo con HTTP autenticado contra NextAuth y revision de logs del dev server.

## Environment

- Base URL: `http://localhost:3000`
- Usuario: `admin@admedia.com`
- Rol: `internal`
- Location: `jVN1Fj8v5EwqM4THt1ND`
- Login: `/api/auth/callback/credentials`

## Auth Smoke

| Caso | Resultado | Nota |
|---|---:|---|
| Rutas protegidas sin sesion | OK | Redirigen `307` a `/api/auth/signin`. |
| Login credentials admin | OK | Crea `authjs.session-token`. |
| `/api/auth/session` autenticado | OK | Devuelve rol `internal` y `locationId`. |
| `/login` | Bug | Devuelve `404`, aunque `proxy.ts` la trata como publica. |

## Pages

| Ruta | Status | Resultado | Nota |
|---|---:|---|---|
| `/` | 200 | OK | Renderiza dashboard/chat principal. |
| `/snapshots` | 200 | OK | Renderiza catalogo. API `/api/snapshots/list` OK. |
| `/cases` | 200 | OK | Renderiza bandeja. API `/api/cases` OK. |
| `/brain` | 200 | Bug funcional | La pagina renderiza, pero su API `/api/lessons` devuelve 500 por tabla faltante. |
| `/settings` | 200 | OK | API `/api/settings/ghl/current` OK. |
| `/admin` | 200 | OK con loading inicial | API `/api/admin/stats` OK. |
| `/admin/health` | 200 | Bug parcial | API smoke OK, pero precision auto-lesson falla 500 por tabla faltante. |
| `/admin/tutorials` | 200 | OK | API `/api/admin/tutorials` OK. |
| `/admin/skill-gaps` | 200 | Bug funcional | API `/api/admin/skill-gaps` devuelve 500 por tabla faltante. |
| `/admin/security` | 200 | Bug funcional | API `/api/admin/security` devuelve 500 por tabla faltante. |
| `/tools/web-builder` | 200 | OK | Renderiza herramienta. No se ejecuto POST de IA en QA para evitar consumo/efectos. |

## API Checks

| Endpoint | Status | Resultado |
|---|---:|---|
| `/api/snapshots/list` | 200 | OK |
| `/api/cases` | 200 | OK |
| `/api/lessons` | 500 | Falla: `no such table: auto_lesson_metric` |
| `/api/settings/ghl/current` | 200 | OK |
| `/api/admin/stats` | 200 | OK |
| `/api/admin/smoke` | 200 | OK |
| `/api/admin/auto-lesson-precision` | 500 | Falla: `no such table: auto_lesson_metric` |
| `/api/admin/tutorials` | 200 | OK |
| `/api/admin/skill-gaps` | 500 | Falla: `no such table: skill_suggestion` |
| `/api/admin/security` | 500 | Falla: `no such table: security_event` |
| `/api/action-logs?limit=30` | 200 | OK |
| `/api/health` | 200 | OK liveness |
| `/api/ready` | 503 | Degraded por memoria en dev: revisar umbral/semantica antes de usarlo como gate automatico. |

## Server Log Evidence

```text
GET /api/lessons error: SqliteError: no such table: auto_lesson_metric
[AutoLesson Precision] Error: no such table: auto_lesson_metric
SqliteError: no such table: skill_suggestion at GET src/app/api/admin/skill-gaps/route.ts
SqliteError: no such table: security_event at GET src/app/api/admin/security/route.ts
[SecurityAudit] Error al registrar evento: SqliteError: no such table: security_event
```

## Bugs Converted To Tasks

- `T-PUL-20`: corregir drift de schema/migraciones para tablas de learning/security/skill suggestions.
- `T-PUL-21`: hacer endpoints admin/learning resilientes ante tablas opcionales ausentes o documentar migracion obligatoria.
- `T-PUL-22`: crear pagina `/login` propia o reconciliar proxy/redirects con `/api/auth/signin`.
- `T-PUL-23`: agregar smoke QA navegable sin dependencia nueva, basado en fetch autenticado.
- `T-PUL-24`: revisar umbral de memoria de `/api/ready` para evitar degraded falso en dev.

## Fix Follow-up

Actualizado 2026-05-06:

- `T-PUL-20` cerrado: `ensureAppSchema()` crea tablas tardias faltantes en SQLite local de forma idempotente.
- `T-PUL-21` cerrado: endpoints admin/learning devuelven estado vacio/accionable si el schema esta incompleto, y hay test del helper de schema.
- `T-PUL-22` cerrado: `/login` existe y redirige a `/api/auth/signin`.
- `T-PUL-23` cerrado: `npm run smoke:navigation` reproduce la pasada con fetch autenticado y sin dependencias nuevas.
- `T-PUL-24` cerrado: memoria en health/readiness queda como warning operativo, no gate critico.

## Acceptance

- [x] Reporte QA por pantalla.
- [x] Cada defecto detectado genera microtarea concreta con ruta exacta.

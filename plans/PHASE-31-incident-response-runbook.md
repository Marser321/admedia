# PHASE 31 — Incident Response Runbook

> **Estado**: 📋 ready (referencia operacional, no proyecto de programación)
> **Predecesoras**: PHASE-30 (sistema en prod) — sin esto no hay incidentes que responder
> **Owner sugerido**: humano (Mario) on-call + L1 para diagnóstico mecánico
> **Decisiones referenciadas**: D-08 (multi-tenant — debug nunca cruza tenants), D-AUD

---

## 🎯 Contexto

Cuando algo falla en producción, **NO querés improvisar**. Este runbook tiene playbooks específicos por tipo de incidente, ordenados por probabilidad.

**Cómo usar este doc**:
1. Identificar síntoma en la sección "🔥 Síntomas comunes".
2. Seguir los pasos del playbook correspondiente.
3. Documentar acciones tomadas en el postmortem (`docs/incidents/POSTMORTEM-YYYY-MM-DD.md`).

---

## 🔥 Síntomas comunes → playbook

| Síntoma | Severity | Playbook |
|---|---|---|
| Health endpoint devuelve 503 | 🔴 P0 | [I-1: Health failing](#i-1-health-endpoint-falla) |
| Chat devuelve "Error del agente" repetidamente | 🟠 P1 | [I-2: Chat broken](#i-2-chat-no-responde) |
| Login no funciona | 🔴 P0 | [I-3: Login broken](#i-3-login-broken) |
| Cron jobs no ejecutan | 🟡 P2 | [I-4: Crons stalled](#i-4-crons-no-ejecutan) |
| GHL API devuelve 401 masivo | 🟠 P1 | [I-5: GHL auth fail](#i-5-ghl-401-masivo) |
| Database connection errors | 🔴 P0 | [I-6: DB down](#i-6-database-down) |
| Gemini rate limit (429 sostenido) | 🟡 P2 | [I-7: Gemini rate limit](#i-7-gemini-rate-limit) |
| Cliente reporta ver datos de OTRO cliente | 🔴🔴 **P0+** | [I-8: Cross-tenant leak](#i-8-cross-tenant-leak) |
| Webhook GHL no llega | 🟡 P2 | [I-9: Webhook silent](#i-9-webhook-silent) |
| Spike en error rate (>10%) | 🟠 P1 | [I-10: Error spike](#i-10-error-spike) |
| Disk full en Postgres | 🟠 P1 | [I-11: Disk full](#i-11-disk-full) |
| Token GHL revocado por cliente | 🟡 P3 | [I-12: Token revoked](#i-12-token-revoked) |

**Severities**:
- 🔴🔴 **P0+**: leak de datos / breach de seguridad → respuesta inmediata + notificación a Mario en cualquier momento
- 🔴 **P0**: app caída para todos → respuesta dentro de 15 min
- 🟠 **P1**: feature crítica caída pero app funciona → respuesta dentro de 1h
- 🟡 **P2**: degradado pero funcional → respuesta dentro de 4h
- 🟢 **P3**: edge case que afecta 1 cliente → respuesta dentro de 24h

---

## I-1: Health endpoint falla

**Síntoma**: `curl https://<dominio>/api/health` devuelve 503 o no responde.

**Diagnóstico**:
```bash
# 1. Ver el detalle del check fallido
curl -s https://<dominio>/api/health | jq

# Output esperado en falla:
# { "status": "degraded", "checks": { "db": { "ok": false, "detail": "..." }, ... } }
```

**Resolución por componente**:

### `db.ok = false`
1. Login en Neon/Vercel Postgres dashboard → verificar status del cluster.
2. Si el cluster está down: esperar (Neon free tier puede pausar — se reactiva en ~5s al primer request).
3. Si está up pero sin conexión: verificar `DATABASE_URL` en Vercel env vars (puede haberse rotado).
4. Si la URL es correcta: probar localmente con la URL de prod:
   ```bash
   psql "$DATABASE_URL" -c "SELECT 1;"
   ```
5. Si falla con auth: la password fue rotada → actualizar env var en Vercel.

### `gemini.ok = false`
- `GEMINI_API_KEYS` vacío en Vercel → re-configurar.
- Las keys revocadas → generar nuevas en Google AI Studio.

### `ghl.ok = false`
- `GHL_API_KEY` o `GHL_LOCATION_ID` vacío → re-configurar.

**Rollback**: si todo falla y necesitás volver online rápido → Vercel deploy anterior (Promote previous).

**Postmortem template**: documentar en `docs/incidents/`.

---

## I-2: Chat no responde

**Síntoma**: Usuario envía mensaje → ve "Error del agente: ..." o spinner infinito.

**Diagnóstico**:
1. Vercel logs filtro: `endpoint:/api/chat status:>=500`.
2. Buscar pattern del error message.

### Patrones comunes:

**"GEMINI_API_KEYS no configurado"**:
- Env var vacía → reconfigurar.

**"GHL 401" / "Authorization invalid"**:
- Token del usuario expiró + refresh falló → ir a I-12.
- Si es masivo (todos los users) → ir a I-5.

**"All keys exhausted"** (rate limit):
- Ir a I-7.

**"Skill X no registrada"**:
- Modelo invocó skill que no existe → bug en deploy o registry rota.
- Verificar en logs `core-bridge`: `Registry: N formal skills loaded`. Si N < 70 → registry parcial.
- Workaround: redeploy. Fix: revisar últimos commits a `skills/index.ts`.

**"ctx.locationId es requerido"**:
- Sesión sin locationId → user no terminó OAuth GHL.
- Workaround: forzar logout + re-login.

---

## I-3: Login broken

**Síntoma**: Usuario hace click "Login" → error o redirect loop.

**Diagnóstico**:
1. Probar login con credentials directo (no OAuth) — bypassa GHL.
2. Si credentials funciona pero OAuth no → problema con GHL marketplace app.
3. Si ninguno funciona → Auth.js / DB problem.

### Sub-casos:

**OAuth GHL falla con "redirect_uri_mismatch"**:
- En GHL Marketplace, la URL configurada no matchea Vercel domain.
- Fix: editar app en marketplace.gohighlevel.com → Redirect URI = `https://<dominio>/api/auth/callback/ghl`.

**Credentials login dice "Invalid credentials"** pero la pass es correcta:
- Verificar que `users.hashedPassword` existe en DB.
- Bcrypt hash format correcto: `$2b$10$...`.

**Redirect loop después del login**:
- Cookie `next-auth.session-token` no se setea.
- Verificar `AUTH_SECRET` está set en Vercel.
- Verificar `NEXTAUTH_URL` matches el dominio actual.

**500 en /api/auth/callback/ghl**:
- Logs Vercel: buscar "OAuth callback".
- Verificar `GHL_CLIENT_ID` + `GHL_CLIENT_SECRET` correctos.

---

## I-4: Crons no ejecutan

**Síntoma**: `auto-lesson`, `learning-collector`, etc. no han corrido en 24h+. `/admin/metrics` no muestra extracciones nuevas.

**Diagnóstico**:
1. Vercel → Project → Cron Jobs → ver "Last execution" de cada cron.
2. Si todos en estado "Never ran" → vercel.json no se aplicó. Re-deploy.
3. Si "Failed" → click para ver logs.

### Sub-casos:

**Cron devuelve 401**:
- `CRON_SECRET` mismatch. Verificar en env vars (Vercel inyecta automáticamente, NO override manual).

**Cron devuelve 500**:
- Bug en el handler. Ver stack trace.
- Workaround: trigger manual con curl mientras se fixea.

**Cron timeout (504)**:
- Vercel free tier limite es 10s. Pro es 60s.
- Si el cron toma más → refactor para procesar en batches.

**Manual trigger**:
```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<dominio>/api/cron/auto-lesson
```

---

## I-5: GHL 401 masivo

**Síntoma**: Múltiples users reportan errores en chat. Logs muestran `GHL 401` en muchas requests distintas.

**Causa probable**: `GHL_API_KEY` global revocado o expirado (no es el de los users, es el del marketplace app).

**Resolución**:
1. Login en marketplace.gohighlevel.com → verificar app status.
2. Si app suspendida → contactar GHL support (puede tomar horas).
3. Si key revocada → generar nueva key → actualizar `GHL_API_KEY` en Vercel.
4. **Migración de tokens de users**: NO requerida — los users tienen su propio `ghlAccessToken` encriptado. El refresh los regenera automáticamente.

**Comunicación**: si la cura toma > 30 min, banner en home: "Servicio GHL temporalmente no disponible — estimado: X horas".

---

## I-6: Database down

**Síntoma**: Health endpoint dice `db.ok=false`. App devuelve 500 en cualquier ruta que toca DB.

**Por proveedor**:

### Neon
- Free tier puede haberse pausado por inactividad → el primer request lo reactiva (~5s).
- Si está down más de 5 min → Neon status page.

### Vercel Postgres
- Vercel status page (status.vercel.com).

**Mitigación si va a tomar > 1h**:
1. Maintenance mode: deploy una versión que devuelva banner "En mantenimiento" en todas las rutas.
2. Notificar clientes principales por email/Slack.

**Después de recuperación**:
- Verificar integridad: `SELECT COUNT(*) FROM "user"` y comparar con backup pre-incidente.
- Si hay perdida de datos: restaurar desde backup más reciente.

---

## I-7: Gemini rate limit (429 sostenido)

**Síntoma**: Logs llenos de `🔄 [429 Error] Rotando a la Key X...`. Chat lento o intermitente.

**Diagnóstico**: spike de tráfico real, o cliente con bot loop.

**Resolución**:

### Si es spike legítimo:
1. Agregar más keys a `GEMINI_API_KEYS` (5-10 keys es normal en escala).
2. Generar nuevas en Google AI Studio (cada Gmail puede tener 1 free).

### Si es bot loop (un cliente):
1. Identificar locationId más activo: `/admin/metrics` filtro últimos 60 min.
2. Verificar si las requests son legítimas (chat normal) o spam (mismos mensajes).
3. Si spam → temporal block del user en DB:
   ```sql
   UPDATE "user" SET role = 'blocked' WHERE id = '...';
   ```
   (requiere agregar role "blocked" al schema si no existe).
4. Contactar al cliente.

**Long-term**: rate limit per-user (PHASE-23 T-23.x sugerido).

---

## I-8: Cross-tenant leak (P0+)

**Síntoma**: Cliente reporta ver datos de OTRO cliente. **GRAVÍSIMO**.

**Acciones inmediatas (orden estricto)**:
1. **Tomar screenshot de la prueba** (correo del cliente, etc).
2. **NO confirmar al cliente todavía** — primero validar.
3. Reproducir en una sesión privada con sus credenciales (con permiso explícito).
4. Si confirmado:
   - **Maintenance mode** inmediato (deploy versión que cierra TODAS las rutas excepto login).
   - Notificar a Mario por canal directo.
5. **Investigar root cause**:
   - Buscar en logs: requests del cliente con `locationId` distinto al suyo.
   - Revisar la API route involucrada — ¿usa `validateLocationOwnership`?
   - Si NO → ahí está el bug.
6. **Fix** + re-deploy + remover maintenance mode.
7. **Comunicación al cliente afectado**:
   - Email transparente: "detectamos un bug, lo arreglamos en X horas, ningún dato fue copiado/exportado, te confirmamos por email cuando esté resuelto".
8. **Postmortem público** dentro de 7 días.

**Compliance**:
- Si el cliente está en EU/UK → notificar autoridad de protección de datos dentro de 72h (GDPR Art. 33).
- Si hay datos médicos → HIPAA.

---

## I-9: Webhook silent

**Síntoma**: Eventos GHL (ContactCreate, etc.) no llegan al sistema. `/admin/webhooks` vacío.

**Diagnóstico**:
1. En GHL Marketplace App → ver Webhook deliveries log.
2. Si GHL está intentando entregar pero falla → ver código de error.

**Sub-casos**:

**GHL muestra 401**:
- `GHL_WEBHOOK_SECRET` mismatch entre nuestro server y la app de GHL.
- Fix: regenerar secret en ambos lados.

**GHL muestra 200 pero `/admin/webhooks` vacío**:
- Bug en handler. Ver Vercel logs.

**GHL muestra 504 (timeout)**:
- Handler tarda > 5s. GHL retry, pero si pasa siempre → refactor para que el dispatch sea async (ya lo es por defecto en T-26.1).

---

## I-10: Error spike

**Síntoma**: Sentry / `/admin/metrics` muestra >10% error rate en última hora.

**Diagnóstico**:
1. Filtrar `request_metric` por última hora con `status >= 500`.
2. Agrupar por endpoint para identificar la ruta culpable.
3. Tomar 3-5 reqIds y buscar en logs el contexto completo.

**Si es 1 endpoint específico**:
- Probable bug en código reciente. Ver últimos deploys en Vercel.
- **Rollback** al deploy anterior si la cura no es < 30 min.

**Si es transversal**:
- Probable infra problem (DB, Gemini, GHL). Ir a I-1, I-5 o I-6.

---

## I-11: Disk full en Postgres

**Síntoma**: errors `disk full` en logs. Inserts fallan.

**Causas comunes**:
- `action_log` o `request_metric` crecieron sin retention policy.
- `webhook_event` con eventos antiguos no purgados.

**Mitigación inmediata**:
```sql
-- Limpiar action_logs > 90 días
DELETE FROM action_log WHERE created_at < NOW() - INTERVAL '90 days';

-- Limpiar request_metric > 30 días
DELETE FROM request_metric WHERE created_at < NOW() - INTERVAL '30 days';

-- Limpiar webhook_event procesados > 30 días
DELETE FROM webhook_event WHERE status = 'processed' AND processed_at < NOW() - INTERVAL '30 days';

-- Vacuum para reclamar espacio
VACUUM FULL;
```

**Long-term**: agregar cron `/api/cron/cleanup` que corra esto semanalmente (ya en vercel.json — verificar que ejecuta).

**Si seguís sin espacio**: upgrade plan de Postgres provider.

---

## I-12: Token revoked

**Síntoma**: 1 cliente reporta "GHL no funciona" después de tiempo.

**Causa**: el cliente revocó el access desde GHL settings, o el token expiró sin refresh.

**Diagnóstico**:
```sql
SELECT id, email, ghl_expires_at, ghl_refresh_token IS NOT NULL as has_refresh
FROM "user"
WHERE email = 'cliente@example.com';
```

**Resolución**:
- Si `has_refresh = true` y `expires_at` > NOW: bug en token-manager → diagnóstico técnico.
- Si `has_refresh = false`: cliente necesita re-autenticar.
  - Email al cliente: "necesitamos que vuelvas a conectar tu cuenta GHL — link aquí".
  - Cliente click → OAuth flow → token nuevo encriptado.

---

## 📋 Postmortem template

`docs/incidents/POSTMORTEM-YYYY-MM-DD.md`:

```md
# Postmortem — [Título corto]

**Fecha**: 2026-XX-XX
**Severidad**: P0 / P1 / P2 / P3
**Detección**: cómo se detectó (cliente reportó / monitor / log)
**Inicio**: HH:MM UTC
**Resuelto**: HH:MM UTC (duración: Xm)

## Resumen ejecutivo
1 párrafo. Qué pasó, a quién afectó, cómo se resolvió.

## Timeline
- HH:MM — primer indicio
- HH:MM — diagnóstico inicial
- HH:MM — fix aplicado
- HH:MM — verificación de resolución

## Root cause
Análisis técnico. Qué exactamente falló.

## Impacto
- N usuarios afectados
- N requests fallidas
- ¿Hubo perdida de datos?

## Acción correctiva inmediata
Qué se hizo para resolver.

## Acciones preventivas
- [ ] Test que cubra este caso
- [ ] Monitor que detecte antes
- [ ] Doc actualizado

## Lecciones aprendidas
Qué cambia en el proceso.
```

---

## 📦 Definition of Done

Este runbook es un documento vivo. NO tiene "closed" — se actualiza con cada incidente.

**Checklist de mantenimiento mensual**:
- [ ] ¿Hay incidentes nuevos no contemplados? Agregar playbook.
- [ ] ¿Cambió el stack? Actualizar comandos.
- [ ] ¿Funciona el rollback? Probar quarterly.

## ⚠️ Anti-patrones

- ❌ Improvisar fix sin diagnóstico → 2 problemas.
- ❌ NO escribir postmortem → repetís el bug.
- ❌ Notificar al cliente sin tener fix → genera ansiedad.
- ❌ Saltar maintenance mode en P0 → más usuarios afectados.

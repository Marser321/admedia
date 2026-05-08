# PHASE 33 — Internal Launch MVP

> **Estado**: 🟢 active (priority MAX)
> **Predecesoras**: typecheck verde + build:web ✅
> **Owner sugerido**: humano + L1/L2 — todas las tareas son tarde-trabajo
> **Audiencia**: equipo de AD Media (devs internos), NO clientes externos

---

## 🎯 Re-definición de alcance

**Lo que somos**: herramienta interna para que devs del equipo configuren CRMs de clientes.

**Lo que NO somos** (todavía): producto SaaS público con multi-tenant strict.

Por lo tanto, **la mitad del backlog escrito previamente queda fuera del MVP de lanzamiento**:

| Fase | Estado para MVP interno |
|---|---|
| 16, 17 | ✅ Útil pero NO bloqueante (tests + QA pueden ir después) |
| 18 (streaming, multi-agent) | ⏸️ Diferido — chat funciona sin streaming |
| 19, 20, 21 (Uroboros V2) | ⏸️ Diferido — el equipo aprueba lecciones manualmente |
| 22 (CI/CD) | ✅ Codex ya cerró lo crítico |
| 23 (OAuth real) | ❌ NO necesario — usamos API key directa de GHL |
| 24 (docs públicos) | ⏸️ Diferido — README interno alcanza |
| 25 (observability) | ⏸️ Diferido — logger Pino instalado, suficiente |
| 26 (webhooks inbound) | ⏸️ Diferido — no son críticos para deploy de snapshots |
| 27 (i18n + a11y) | ⏸️ Diferido — equipo es hispanohablante |
| 28 (analytics) | ⏸️ Diferido |
| 29 (deuda técnica) | ⏳ En curso, no bloqueante |
| 30 (production go-live formal) | ⏸️ Reemplazado por este PHASE-33 |
| 31 (incident runbook) | ⏸️ Diferido — equipo coordina por Slack si rompe |
| 32 (customer onboarding) | ⏸️ Diferido — no hay clientes externos todavía |

---

## ✅ Estado actual confirmado (audit 2026-05-08)

**Funciona HOY sin tocar nada**:
- ✅ Login internal con email/password (NextAuth + Drizzle)
- ✅ `/api/snapshots/list` lista 4 base + customs por locationId
- ✅ `/api/snapshots/[id]` detalle de snapshot
- ✅ `/api/snapshots/[id]/customize` clona + edita
- ✅ `/api/snapshots/deploy` despliega con doble confirmación → applied + manualRequired
- ✅ `/api/snapshots/[id]/compare` calcula diff con sub-cuenta GHL real
- ✅ `/api/settings/ghl` guarda API key + locationId encriptados por usuario
- ✅ Chat `/api/chat` con 25+ skills GHL operativas
- ✅ `/api/lessons/extract` (manual desde caso cerrado)
- ✅ 70 skills formales registradas (contacts, tags, pipelines, custom_fields, calendars, workflows, etc.)
- ✅ `npm install`, `db:push`, `db:seed`, `dev:web`, `build:web` — verdes
- ✅ Typecheck + tests + smoke verdes
- ✅ Multi-tenant guard a nivel API (suficiente — los devs no van a hackearse a sí mismos)
- ✅ Doble confirmación para escrituras destructivas

**Workarounds aceptables (no fix HOY)**:
- ⚠️ Workflows + Forms se crean manualmente en GHL UI (gap de API documentado en `ghl_api_gaps.md`).
- ⚠️ Cambiar de cliente requiere editar `/settings` cada vez (~30 segundos).
- ⚠️ Chat sin streaming SSE — funcional pero se ve "lento" (~5-15s por respuesta).
- ⚠️ Errores en chat aparecen en historial sin toast — visible al leer la conversación.

---

## 📋 Microtareas mínimas para lanzamiento (~6 horas total)

### T-33.1 [L1] — Selector de cliente activo en sidebar (30-60 min)

**Problema**: cambiar de cliente requiere navegar a `/settings`, editar API key + locationId, volver. ~30 segundos por switch.

**Archivos**:
- `apps/web/src/components/layout/Sidebar.tsx` (modificar)
- `apps/web/src/app/api/settings/ghl/locations/route.ts` (nuevo — listar cuentas guardadas)
- Schema: agregar tabla `saved_locations` (o reusar `users.savedLocations` JSON column)

**Implementación mínima** (sin DB nueva — usa env var como override):
- Sidebar muestra `Cliente activo: <name> (<locationId>)`
- Click → modal con 2 opciones:
  - "Cambiar API key + locationId" → redirige a `/settings`
  - "Switch rápido" → dropdown con últimos 5 locationIds usados (de `users.recentLocations` JSON)

**Acceptance**:
- Click en switcher cambia el `locationId` de la sesión sin reload completo.
- El próximo chat usa el nuevo locationId.

**Implementación robusta** (con DB nueva — para V1.1, no bloqueante):
- Tabla `saved_locations(id, userId, locationId, label, ghlApiKey, createdAt)` — el dev guarda 5-10 cuentas con label legible.
- Switcher muestra todas + "Add new".

---

### T-33.2 [L2] — Diff pre-deploy visible automático (1-2h)

**Problema**: deploy pide confirmación pero el dev no sabe qué va a cambiar exactamente. El endpoint `/compare` existe pero la UI no lo llama antes de deploy.

**Archivos**:
- `apps/web/src/app/[locale]/snapshots/[id]/page.tsx` (modificar `handleDeploy`)
- `apps/web/src/components/snapshots/deploy-preview-modal.tsx` (nuevo)

**Implementación**:
1. Cuando el dev click "Desplegar":
   - Modal abre.
   - GET `/api/snapshots/[id]/compare?locationId=<active>` → devuelve `diffs`.
   - Modal muestra:
     - **Items que se van a CREAR**: custom_fields nuevos, tags nuevos, etc.
     - **Items que YA EXISTEN** (skip o conflict warning): "Custom field 'Tipo de Trámite' ya existe — se omitirá".
     - **Items MANUALES**: lista de workflows + forms con instrucciones.
2. Botón "Confirmar Deploy" sigue habilitado.
3. Botón "Cancelar" cierra.

**Acceptance**:
- Antes de cualquier deploy, el dev ve lista clara de qué va a crear.
- Si hay 0 items nuevos → mensaje "Nada que crear, snapshot ya está aplicado".

---

### T-33.3 [L1] — Toast de errores en chat (45 min)

**Problema**: cuando una skill falla (ej: "GHL 401"), el agente devuelve `Error: ...` como texto en la conversación. El dev tiene que leer el mensaje completo para entender que falló.

**Archivos**:
- `apps/web/src/components/chat/chat-interface.tsx` (modificar)
- Usa `sonner` que ya está en deps (verificar con `grep sonner apps/web/package.json`).

**Implementación**:
- Detectar en respuesta del agente si contiene `❌` o "Error:" o status 5xx.
- Si match → `toast.error(<resumen del error>)`.
- Mensaje completo sigue en el historial para audit.

**Acceptance**:
- Skill que falla → toast visible.
- Skill exitosa → ningún toast (no spam).

---

### T-33.4 [L2] — Dashboard `/admin/deployments` (1-2h)

**Problema**: cada deploy se persiste en tabla `snapshotDeployments` pero no hay UI. El dev no puede revisar "¿qué desplegué a esta cuenta hace 1 mes?".

**Archivos**:
- `apps/web/src/app/[locale]/admin/deployments/page.tsx` (nuevo)
- `apps/web/src/app/api/admin/deployments/route.ts` (nuevo)

**Implementación**:
- Tabla con columnas: `fecha`, `cliente (locationId)`, `snapshot`, `aplicados`, `manuales`, `errores`, `status`, `dev (userId)`.
- Filtros: por dev, por cliente, por fecha.
- Click en una fila → expand con detalle: lista de items aplicados + manualRequired + errors.
- Solo accesible por role=internal.

**Endpoint**:
```ts
GET /api/admin/deployments?from=DATE&to=DATE&locationId=...&userId=...
→ paginado, ordenado por fecha desc
```

**Acceptance**:
- Tabla con últimos 50 deploys visible.
- Filtro por cliente funciona.
- Detalle muestra el JSON de result completo.

---

### T-33.5 [L1] — Smoke test de "lanzamiento" (30 min, humano)

**Playbook ejecutable** (correr una vez antes de avisar al equipo que pueden usar):

```bash
# 1. Setup limpio
cd app_inteligencia
rm -rf node_modules apps/web/sqlite.db
npm install
cp apps/web/.env.example apps/web/.env
# Editar .env con: GEMINI_API_KEYS, GHL_API_KEY, GHL_LOCATION_ID, NEXTAUTH_SECRET

# 2. DB
npm run db:push --workspace=web
npm run db:seed --workspace=web

# 3. Build verde
npm run typecheck
npm run build:web

# 4. Dev arranca
npm run dev:web
# → abrir http://localhost:3000
```

**Validación manual** (15 min):
- [ ] Login con seed user funciona
- [ ] `/snapshots` muestra 4 base + customs
- [ ] Click en `migratorio` → veo detalle completo
- [ ] Click "Personalizar" → puedo editar nombre + un custom field
- [ ] "Guardar como custom" → aparece en lista con badge "Personalizado"
- [ ] Click "Comparar contra mi sub-cuenta" → muestra diffs reales
- [ ] Click "Desplegar" → confirmar → resultado con applied + manualRequired
- [ ] Verificar en GHL UI que los custom_fields se crearon
- [ ] `/` chat → "Listá mis pipelines de la cuenta activa" → respuesta real
- [ ] `/admin` → ver stats (conversaciones, locations, lessons)
- [ ] `/admin/deployments` (después de T-33.4) → ver el deploy recién hecho

**Acceptance**:
- 10/10 pasos verdes → mandar email/Slack al equipo: "App lista para uso interno, quickstart en `apps/web/README.md`".

---

## 🚀 Camino mínimo al lanzamiento

| Día | Tareas | Resultado |
|---|---|---|
| **Día 1** (mañana) | T-33.1 + T-33.3 | Switcher + toast errores → UX usable |
| **Día 1** (tarde) | T-33.2 | Diff pre-deploy → confianza para apretar Confirmar |
| **Día 2** (mañana) | T-33.4 | Dashboard de auditoría → trazabilidad |
| **Día 2** (tarde) | T-33.5 | Smoke run + comunicación al equipo |

**Tiempo total**: ~2 días con 1 dev a tiempo parcial. Posible 1 día con 2 devs (L1 + L2 en paralelo).

---

## 📦 Definition of Done (lanzamiento interno)

- [ ] T-33.1 a T-33.4 completas
- [ ] T-33.5 smoke playbook 10/10 verde
- [ ] README quickstart vigente (4 pasos copy-paste)
- [ ] 2 devs del equipo confirman: "loguié, deployé, funciona"
- [ ] Email/Slack al equipo con link, credenciales del primer admin, y nota: "Es V1 interna — workflows/forms son manuales, hay diff visible antes de deploy"

---

## ⚠️ Lo que QUEDA fuera del MVP (parking lot consciente)

Para próximas iteraciones cuando el equipo lo pida:

1. **Streaming SSE en chat** (T-18.1) — UX más fluida pero no bloqueante.
2. **OAuth real GHL** (T-23.3) — solo cuando se quiera onboardear cliente externo.
3. **Auto-extracción de lecciones** (PHASE-19) — el equipo aprueba manual mientras tanto.
4. **Sentry / error tracking** (T-25.5) — logger Pino + Vercel logs alcanzan para V1.
5. **Tests E2E completos** (PHASE-16) — los unit tests de Codex cubren lo crítico.
6. **i18n / a11y / dark mode** (PHASE-27) — equipo hispanohablante en light mode.
7. **Webhooks inbound de GHL** (PHASE-26) — no se necesita para deploy de snapshots.
8. **InsForge migration** — sigue como objetivo de "producción real" pero V1 con SQLite + NextAuth está OK.

Si surge un bug bloqueante en uso real → **PHASE-31 incident runbook** se reactiva caso por caso.

---

## 🔍 Notas de riesgos

- **Riesgo bajo**: Workflows y Forms manuales — documentado, dev sabe qué hacer.
- **Riesgo medio**: Si dev se equivoca de `locationId` activo → puede deployar a cuenta incorrecta. **Mitigación**: T-33.2 diff pre-deploy + T-33.1 sidebar muestra siempre cuenta activa.
- **Riesgo bajo**: Pérdida de DB SQLite local — solo afecta historial de chats, no a snapshots (que viven en YAML).

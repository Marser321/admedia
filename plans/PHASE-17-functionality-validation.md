# PHASE 17 — Functionality Validation Sprint

> **Estado**: 📋 lista para ejecutar
> **Predecesoras**: PHASE-15 (bug fixes) + PHASE-16 (tests automáticos) — recomendable cerrar primero
> **Owner sugerido**: L1 (Haiku) o humano
> **Tipo de trabajo**: QA manual + verificación de smoke

---

## 🎯 Contexto

Después del audit Opus + PHASE-15/16, el código pasa typecheck y tests unitarios. Pero eso NO garantiza que la app funcione end-to-end con datos reales. Esta fase es **validación funcional manual** — playbooks ejecutables que un humano (o un modelo con browser-use) puede correr para detectar regresiones reales.

**Objetivo**: producir un reporte ejecutivo listo para Mario con el estado real de cada flujo crítico.

---

## 📋 Microtareas

### T-17.1 [L1, manual] — Playbook: flujo completo de chat

**Archivo a crear**: `app_inteligencia/qa/playbook-chat-flow.md`

**Pasos**:
1. `npm run dev --workspace=web` arranca sin errores.
2. Abrir `http://localhost:3000`.
3. Login con usuario seed (ver `apps/web/src/lib/db/seed.ts` para credenciales).
4. Click en `/` (home) → `ChatInterface` se renderiza.
5. Si hay GEMINI_API_KEYS configurado: enviar "Listá los pipelines de mi cuenta".
   - Esperado: respuesta con tool call → resultado real (si hay GHL_API_KEY) o error claro (si no).
6. Si no hay key: enviar mensaje cualquiera → fallback con mensaje del sistema (no crash).
7. Verificar en DB (`apps/web/sqlite.db`):
   - Tabla `conversation`: hay 1 fila nueva con `userId`, `locationId` correctos.
   - Tabla `message`: 2 mensajes (user + assistant).
   - Tabla `action_log`: 1 fila tipo `LLM_THOUGHT`.
8. Toggle "Dev mode" desde el Topbar → ActionLogConsole aparece a la derecha.
9. Toggle "Tutor mode" → mensajes futuros incluyen `<tutor-insight>`.
10. Ir a `/cases` → conversación recién creada aparece.
11. Click en la conversación → `/cases/[id]` muestra mensajes.
12. Click en "Cerrar y Extraer Lección" → lección candidata creada en DB tabla `lesson`.
13. Ir a `/brain` → la lección aparece en kanban "Pendientes".

**Reportar para cada paso**: ✅ ok / ⚠️ funciona pero con detalle / ❌ rompe (con stack trace).

**Criterio de aceptación**: documento Markdown con resultado de cada paso. Si algún paso falla, abrir issue separado con bug específico.

---

### T-17.2 [L1, manual] — Playbook: snapshot evolution flow

**Archivo a crear**: `app_inteligencia/qa/playbook-snapshot-flow.md`

**Pre-requisito**: GHL_API_KEY + GHL_LOCATION_ID configurados con sub-cuenta de prueba.

**Pasos**:
1. Login como internal.
2. Ir a `/snapshots` → ver 4 base snapshots del catálogo (migratorio, inmobiliaria, gimnasios, reparacion_credito).
3. Click "Ver Detalles" en `migratorio` → `/snapshots/migratorio` se renderiza con 7 tabs (General, Campos, Tags, Pipelines, Workflows, KB, Configuración).
4. Click en cada tab — verificar que data está poblada.
5. Click "Editar / Personalizar" → `/snapshots/migratorio/edit`.
6. Cambiar nombre a "Migratorio - Test QA".
7. En tab "Campos": eliminar 1 custom field.
8. En tab "Workflows": agregar 1 nuevo paso a un workflow.
9. Click "Guardar como custom" → ver feedback "Custom snapshot creado".
10. Verificar redirect a `/snapshots/custom:<uuid>/edit`.
11. Verificar en DB tabla `custom_snapshot`: nueva fila con `baseSnapshotId="migratorio"`, `locationId` correcto.
12. Volver a `/snapshots` → ver 4 base + 1 custom (con badge "Personalizado").
13. (PHASE-15 T-15.2 requerido) Click "Editar" en el custom → vuelve al editor.
14. (PHASE-15 T-15.2 requerido) Click "Eliminar" → confirm → custom desaparece.

**Si hay GHL real disponible**:
15. Click "Desplegar" en un base snapshot → confirmar → ver resultado con `applied[]`, `manualRequired[]`.
16. Verificar en GHL que los custom_fields y tags se crearon.
17. Verificar que workflows + forms aparecen en `manualRequired` con instrucciones.

**Criterio de aceptación**: documento con cada paso ✅/⚠️/❌. Bugs encontrados → issues separados.

---

### T-17.3 [L1, manual] — Validar telegram-adapter sigue funcional

**Pre-requisito**: TELEGRAM_BOT_TOKEN en `.env`.

**Pasos**:
1. `cd app_inteligencia && npm run start:telegram` — el bot inicia sin errores.
2. Verificar que el log muestra "Skills cargadas: 70" o número similar.
3. Si rompió: probable que `packages/telegram-adapter/src/index.ts` aún importe del difunto `tools.ts` o `legacy_bridge.ts`.
4. Fix mecánico: reemplazar imports legacy por `import { allFormalSkills, createSkillsRegistry } from "@inteligencia/core"`.
5. Enviar `/start` al bot vía Telegram.
6. Enviar "Listá mis pipelines" — esperado: tool call + respuesta de GHL.
7. Comparar paridad funcional con la web (debe operar idéntico).

**Reportar**:
- ✅ Bot arranca y responde
- ⚠️ Bot arranca pero funciones específicas fallan (cuáles)
- ❌ Bot no arranca (con stack trace + fix sugerido)

**Criterio de aceptación**: doc con estado del bot + lista de fixes si los hay.

---

### T-17.4 [L1, manual] — Smoke navigation de TODAS las páginas

**Archivo a crear**: `app_inteligencia/qa/playbook-navigation-smoke.md`

Para cada ruta listada abajo, verificar:
- Renderiza sin error 500
- No hay errores rojos en consola del browser
- Hydration mismatch ausente
- Botones principales funcionan (no rompen al click)

**Rutas a validar**:
| Ruta | Login requerido | Role | Esperado |
|---|---|---|---|
| `/login` | no | — | Form de login |
| `/` | sí | any | Chat |
| `/cases` | sí | any | Lista de casos |
| `/cases/<id>` | sí | any | Detalle de caso |
| `/snapshots` | sí | any | Lista snapshots |
| `/snapshots/migratorio` | sí | any | Detalle base |
| `/snapshots/migratorio/edit` | sí | any | Editor |
| `/brain` | sí | any | Kanban lessons |
| `/capabilities` | sí | any | Mapa de skills |
| `/settings` | sí | any | 3 tabs |
| `/tools/web-builder` | sí | any | Split panel |
| `/admin` | sí | internal | Dashboard |
| `/admin/lessons` | sí | internal | Lessons admin |
| `/admin/lessons/<id>` | sí | internal | Detalle |
| `/admin/health` | sí | internal | Smoke results |
| `/admin/tutorials` (PHASE-15 T-15.4) | sí | internal | Tutorial editor |
| `/admin/security` (PHASE-16 si existe) | sí | internal | Audit log |
| `/403` | — | — | Forbidden |
| `/not-found` | — | — | 404 |

**Reportar como tabla con resultados**.

---

### T-17.5 [L1, manual] — Validar npm scripts críticos

**Pasos**:
1. Limpiar: `rm -rf node_modules apps/*/node_modules packages/*/node_modules && rm -rf apps/web/.next`
2. `npm install` desde raíz — debe terminar sin errores (warnings son OK).
3. `npm run typecheck` — verde.
4. `npm test` (si está configurado) — todos los tests pasan.
5. `npm run build --workspace=web` — build exitoso.
6. `npm run start --workspace=web` — server arranca en puerto 3000.
7. `cd packages/core && npm run smoke` (con env vars) — smoke runner ejecuta.

**Reportar tiempos y outputs**. Si alguno falla → fix-it ticket separado.

---

### T-17.6 [L1] — Auditoría de console.log/error residuales

**Comando**:
```bash
cd app_inteligencia
grep -rn "console.log\|console.error\|console.warn" \
  apps/web/src \
  packages/core/src \
  --include="*.ts" --include="*.tsx" \
  | grep -v "__tests__" \
  | grep -v "__smoke__" \
  > qa/console-logs-found.txt
```

**Categorizar cada match**:
- ✅ **Mantener**: errores genuinos (catch blocks que loguean para debugging en prod).
- ⚠️ **Convertir a logger estructurado**: cuando el proyecto adopte `pino` o similar (PHASE-17 futura).
- ❌ **Eliminar**: debug temporal (`console.log("hola")`, `console.log("Catalog path:", path)`, etc.).

**Output**: `qa/console-logs-found.txt` con cada línea anotada con categoría. Modelo pequeño puede aplicar los ❌ con Edit tool.

**Criterio de aceptación**:
- 0 `console.log` puramente de debug en hot paths (rutas API, runtime).
- Mantener `console.error` en catch blocks de production code.
- Documentar en el doc qué política se siguió.

---

## 🔍 Cómo ejecutar

| Microtarea | Owner | Tiempo | Pre-requisitos |
|---|---|---|---|
| T-17.1 | Humano + L1 | 30 min | dev server + seed user |
| T-17.2 | Humano + L1 | 1h | GHL sandbox |
| T-17.3 | Humano + L1 | 30 min | Telegram bot token |
| T-17.4 | L1 con browser | 1h | dev server |
| T-17.5 | L1 | 30 min | Node.js + npm |
| T-17.6 | L1 | 30 min | Repo limpio |

**Total estimado**: ~4 horas de QA real.

## 📦 Reporte ejecutivo final

Crear `app_inteligencia/qa/REPORT-2026-05-XX.md` consolidando los 6 playbooks:

```md
# Reporte de QA — Inteligencia GHL

**Fecha**: 2026-05-XX
**Versión**: post-PHASE-17
**Tester**: <nombre>

## Resumen ejecutivo
- ✅ X / Y flujos funcionan correctamente
- ⚠️ A / Y con caveats menores
- ❌ B / Y bloqueantes

## Flujos validados
| Flujo | Estado | Notas |
|---|---|---|
| Chat E2E (T-17.1) | | |
| Snapshot Evolution (T-17.2) | | |
| Telegram (T-17.3) | | |
| Navegación (T-17.4) | | |
| Build & Run (T-17.5) | | |
| Console logs (T-17.6) | | |

## Bugs encontrados
1. ...
2. ...

## Recomendaciones
- Antes de demo a Mario: arreglar bugs ❌
- Antes de prod: ...
```

---

## ⚠️ Restricciones

- Esta fase es ENTERAMENTE de validación — **no modificar código** salvo para fixes triviales encontrados durante el flujo (typo en mensaje de error, console.log obvio).
- Bugs no triviales → abrir issue separado y referenciar.
- No saltarse pasos de los playbooks por "obviedad" — el objetivo es detectar gap entre lo que creemos que funciona y lo que realmente funciona.

## 📦 Definition of Done

- [ ] 6 playbooks ejecutados y documentados en `app_inteligencia/qa/`
- [ ] Reporte ejecutivo final creado
- [ ] Lista de bugs / issues abiertos
- [ ] Mario aprueba el reporte

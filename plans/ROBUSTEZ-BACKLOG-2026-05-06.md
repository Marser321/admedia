# Robustez Backlog 2026-05-06

Backlog operativo posterior al Delta 26/27/28. Objetivo: pasar de "baseline verde" a flujos de producto robustos con QA navegada, estados reales, cobertura de UI y deuda residual controlada.

## T-ROB-01 · [L2] Auditar QA visual con datos reales

**Contexto**: `smoke:navigation` valida status HTTP, pero no confirma que las pantallas sean usables con datos reales ni que los estados vacios/error se vean correctos.

**Archivos**:
- `qa/PRODUCT-QA-2026-05-06.md` (crear)
- `scripts/navigation-smoke.ts` (modificar si aparece una ruta critica faltante)

**Dependencias**: Delta 26/27/28 cerrado.

**Plantillas / referencias**:
- `qa/NAVIGATION-QA-2026-05-06.md` - formato de reporte navegable.
- `docs/audits/AUDIT-ROBUSTEZ-PRODUCTO-2026-05-06.md` - hallazgos fuente.

**Implementacion**:
1. Levantar `npm run dev:web`.
2. Ejecutar `npm run smoke:navigation`.
3. Revisar manualmente rutas core: `/es`, `/es/snapshots`, `/es/cases`, `/es/brain`, `/es/settings`, `/es/admin`, `/es/tools/web-builder`.
4. Documentar por pantalla: status, contenido esperado, estados vacios/error, interacciones dudosas y bugs.
5. Convertir cada bug en `T-ROB-*` nueva o enlazarlo a una tarea existente.

**Criterio de aceptacion**:
- [x] `qa/PRODUCT-QA-2026-05-06.md` existe.
- [x] Cada pantalla core tiene resultado `OK`, `Bug` o `Pendiente humano`.
- [x] Cada bug tiene ruta, impacto y verificacion.

**Out of scope**:
- No implementar fixes visuales grandes en esta tarea.
- No instalar Playwright/Lighthouse/axe.

**Comando de verificacion**:
```bash
cd app_inteligencia && npm run smoke:navigation
```

**Estado**: Done. Ver `qa/PRODUCT-QA-2026-05-06.md`.

## T-ROB-02 · [L2] Robustecer snapshots UI y flujo deploy/customize

**Contexto**: snapshots tienen tests API y smoke, pero falta validar UI profunda: catalogo, detalle, edit, draft, dry-run, deploy y estados de error.

**Archivos**:
- `apps/web/src/app/[locale]/snapshots/page.tsx` (modificar)
- `apps/web/src/app/[locale]/snapshots/[id]/page.tsx` (modificar)
- `apps/web/src/app/[locale]/snapshots/[id]/edit/page.tsx` (modificar)
- `apps/web/__tests__/api/snapshots.test.ts` (modificar si falta caso API)

**Dependencias**: T-ROB-01 o evidencia equivalente.

**Plantillas / referencias**:
- `apps/web/__tests__/api/snapshots.test.ts` - cobertura API existente.
- `apps/web/src/components/snapshots/json-override-editor.tsx` - patron de estados interactivos.

**Implementacion**:
1. Identificar botones sin feedback/loading/error.
2. Validar que deploy/customize mantengan doble confirmacion y `locationId`.
3. Agregar empty/error states donde la UI asuma datos.
4. Agregar tests focales si el bug vive en API o contrato de payload.

**Criterio de aceptacion**:
- [x] Flujos snapshot principales no tienen botones mudos o errores silenciosos.
- [x] `npm run test --workspace=web -- snapshots` verde.
- [x] `npm run build:web` verde.

**Out of scope**:
- No cambiar catalogo YAML ni modelo de snapshots.

**Comando de verificacion**:
```bash
cd app_inteligencia && npm run test --workspace=web -- snapshots && npm run build:web
```

**Estado**: Done. Se localizaron rutas internas de snapshots, se agregaron errores visibles para catalogo/diff/deploy/audit y se tiparon resultados de deploy/drift.

## T-ROB-03 · [L2] Robustecer cases/brain learning loop

**Contexto**: cases y brain son flujos centrales del learning loop. Hay tests API, pero falta QA UI de cierre de caso, extraccion de lecciones y estados empty/error.

**Archivos**:
- `apps/web/src/app/[locale]/cases/page.tsx` (modificar)
- `apps/web/src/app/[locale]/cases/[id]/page.tsx` (modificar)
- `apps/web/src/app/[locale]/brain/page.tsx` (modificar)
- `apps/web/__tests__/api/cases.test.ts` (modificar si falta caso API)

**Dependencias**: T-ROB-01 o evidencia equivalente.

**Plantillas / referencias**:
- `apps/web/__tests__/api/cases.test.ts` - cobertura API existente.
- `apps/web/src/components/cases/close-case-button.tsx` - flujo de cierre.

**Implementacion**:
1. Validar lista, detalle y cierre de caso.
2. Validar brain con tabla vacia y con lecciones.
3. Asegurar mensajes de error visibles si API falla.
4. Agregar test API si aparece una regresion de cierre/extraccion.

**Criterio de aceptacion**:
- [ ] `/es/cases`, `/es/cases/[id]` y `/es/brain` tienen loading/empty/error coherente.
- [ ] `npm run test --workspace=web -- cases` verde.
- [ ] `npm run smoke:navigation` verde.

**Out of scope**:
- No redisenar el learning loop ni cambiar prompts de extraccion.

**Comando de verificacion**:
```bash
cd app_inteligencia && npm run test --workspace=web -- cases && npm run smoke:navigation
```

## T-ROB-04 · [L2] Robustecer settings GHL

**Contexto**: settings GHL ya tiene seguridad base, pero la UX debe cubrir token ausente, token guardado, errores y restricciones por rol/location.

**Archivos**:
- `apps/web/src/app/[locale]/settings/page.tsx` (modificar)
- `apps/web/src/app/api/settings/ghl/route.ts` (modificar si falta contrato)
- `apps/web/src/app/api/settings/ghl/current/route.ts` (modificar si falta contrato)
- `apps/web/__tests__/api/settings-ghl.test.ts` (modificar)

**Dependencias**: ninguna.

**Plantillas / referencias**:
- `apps/web/__tests__/api/settings-ghl.test.ts` - tests actuales.
- `apps/web/src/lib/crypto.ts` - cifrado de secretos.

**Implementacion**:
1. Validar estados UI: sin token, token configurado, guardando, error.
2. Confirmar que no se muestra `ghlApiKey` en claro.
3. Confirmar restricciones client/internal por `locationId`.
4. Agregar test si aparece gap de contrato.

**Criterio de aceptacion**:
- [ ] Settings no expone secretos.
- [ ] Cliente cross-tenant sigue rechazado.
- [ ] `npm run test --workspace=web -- settings-ghl` verde.

**Out of scope**:
- No implementar OAuth GHL nuevo.

**Comando de verificacion**:
```bash
cd app_inteligencia && npm run test --workspace=web -- settings-ghl && npm run build:web
```

## T-ROB-05 · [L1] Expandir traduccion editorial incremental

**Contexto**: `messages/es.json` y `messages/en.json` cubren principalmente Analytics; la mayoria del texto de UI sigue hardcodeado.

**Archivos**:
- `apps/web/messages/es.json` (modificar)
- `apps/web/messages/en.json` (modificar)
- `apps/web/src/app/[locale]/admin/page.tsx` (modificar)
- `apps/web/src/components/analytics/AnalyticsGrid.tsx` (modificar)

**Dependencias**: T-DELTA-06 done, T-DELTA-07 done.

**Plantillas / referencias**:
- `apps/web/messages/es.json` - namespace `Analytics`.
- `apps/web/src/app/[locale]/admin/page.tsx` - uso actual de `useTranslations`.

**Implementacion**:
1. Completar primero namespace `Analytics` para textos restantes de `/es/admin`.
2. Reemplazar textos hardcodeados de admin/analytics por `t(...)`.
3. Mantener espanol como fuente primaria y traduccion inglesa directa.

**Criterio de aceptacion**:
- [ ] `/es/admin` no tiene textos analytics hardcodeados salvo labels tecnicos como `locationId`.
- [ ] `npm run build:web` verde.

**Out of scope**:
- No traducir toda la app en esta tarea.

**Comando de verificacion**:
```bash
cd app_inteligencia && npm run build:web
```

## T-ROB-06 · [L1] Re-auditar logs residuales actuales

**Contexto**: `qa/console-logs-found.txt` es historico y contiene rutas antiguas. Falta reporte actualizado post Delta para separar logs permitidos de deuda real.

**Archivos**:
- `qa/console-logs-found.txt` (modificar)
- `docs/audits/TODO-LOGS-ROBUSTEZ-2026-05-06.md` (crear)

**Dependencias**: Delta cerrado.

**Plantillas / referencias**:
- `qa/console-logs-found.txt` - formato actual.
- `docs/audits/TODO-CLASSIFICATION-2026-05-06.md` - estilo de clasificacion de deuda.

**Implementacion**:
1. Regenerar busqueda actual de `console.log`, `console.warn`, `console.error`.
2. Clasificar por: runtime sensible, UI benigno, scripts dev, core verbose.
3. Crear microtareas nuevas solo para logs sensibles o ruidosos en produccion.

**Criterio de aceptacion**:
- [ ] Reporte actualizado existe.
- [ ] Logs sensibles tienen tarea accionable o justificacion.

**Out of scope**:
- No limpiar todos los logs globales en esta tarea.

**Comando de verificacion**:
```bash
cd app_inteligencia && powershell -Command "Get-ChildItem -Path .\\apps\\web\\src,.\\packages\\core\\src -Recurse -File | Select-String -Pattern 'console\\.log|console\\.warn|console\\.error'"
```

## T-ROB-07 · [L1] Pulir heading accesible de cases

**Contexto**: QA navegada detecto que `/es/cases` expone el `h1` como `Bandeja de Casos0`, porque el contador queda concatenado al titulo.

**Archivos**:
- `apps/web/src/app/[locale]/cases/page.tsx`
- `qa/PRODUCT-QA-2026-05-06.md` (referencia)

**Dependencias**: T-ROB-01 done.

**Implementacion**:
1. Separar visual y semanticamente el contador del `h1`.
2. Mantener el contador visible para usuarios.
3. Evitar que el nombre accesible del titulo concatene el numero sin espacio.

**Criterio de aceptacion**:
- [ ] Browser/DOM snapshot no reporta `Bandeja de Casos0` como `h1`.
- [ ] La pantalla sigue mostrando el total de casos.
- [ ] `npm run build:web` verde.

**Out of scope**:
- No cambiar el contrato de `/api/cases`.
- No redisenar el listado de casos.

**Comando de verificacion**:
```bash
cd app_inteligencia && npm run build:web && npm run smoke:navigation
```

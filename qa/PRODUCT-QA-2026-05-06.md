# Product QA - 2026-05-06

## Scope

T-ROB-01. Pasada navegada con datos reales sobre rutas core localizadas despues del Delta 26/27/28.

## Environment

- Base URL: `http://localhost:3000`
- Dev server: `npm run dev:web`
- Browser: Codex Browser Use, backend `iab`
- Usuario: `admin@admedia.com`
- Rol: `internal`
- Locale: `es`

## Baseline

- [pass] `npm run typecheck`
- [pass] `npm run test --workspace=web`
- [pass] `npm run build:web`
- [pass] `npm run smoke:navigation`

## Browser Findings

| Ruta | Resultado | Evidencia | Pendiente |
|---|---|---|---|
| `/es` | OK | Renderiza `Mentor GHL`, herramientas principales y topbar. Consola sin errores despues del fix de tema. | QA profunda del chat queda para rebanada dedicada. |
| `/es/snapshots` | OK | Renderiza `Catalogo de Snapshots`, filtros y acciones `Auditar Estado (Drift)` / `Importar URL`. | T-ROB-02 cubre deploy/customize/edit/dry-run. |
| `/es/cases` | Bug menor | Renderiza empty state `Bandeja despejada`, pero el `h1` accesible queda como `Bandeja de Casos0` por el contador pegado al titulo. | T-ROB-07. |
| `/es/brain` | OK | Renderiza `Cerebro Estrategico`, filtros y metricas vacias sin errores. | T-ROB-03 cubre lecciones con datos y cierre del loop. |
| `/es/settings` | OK | Renderiza secciones de perfil, integraciones GHL y preferencias. | T-ROB-04 cubre estados de secreto/token y errores. |
| `/es/admin` | OK | Renderiza datos reales: conversaciones, locaciones, lecciones, logs, charts vacios y conversaciones recientes. | T-ROB-05 cubre traduccion editorial restante. |
| `/es/tools/web-builder` | OK | Renderiza `Prompt Engineer Web`, chat y panel de prompt. | No se ejecuto POST de IA para evitar consumo. |

## Issue Fixed During QA

### T-ROB-01A - Theme hydration mismatch

- **Ruta**: todas las rutas con `Topbar`.
- **Archivo**: `apps/web/src/components/layout/Topbar.tsx`.
- **Impacto**: React reportaba hydration mismatch porque `next-themes` resolvia `resolvedTheme` solo en cliente, cambiando icono, `aria-label` y `aria-pressed` del boton de tema entre SSR y cliente.
- **Fix**: se agrego guardia `mounted` para renderizar un estado estable hasta que el componente monte.
- **Verificacion**: Browser QA post-fix con `tab.dev.logs({ levels: ["error"] })` devuelve `[]`.

## Bugs Converted To Tasks

### T-ROB-07 - Cases heading counter spacing

- **Nivel**: L1
- **Ruta**: `/es/cases`
- **Archivo**: `apps/web/src/app/[locale]/cases/page.tsx`
- **Impacto**: el nombre accesible del `h1` queda como `Bandeja de Casos0`, lo que degrada lectura por screen reader y polish visual.
- **Criterio**: el titulo y contador deben tener separacion semantica/visual; el nombre accesible del `h1` no debe concatenar el contador sin espacio.
- **Verificacion**: Browser QA o DOM snapshot muestra `Bandeja de Casos` como titulo y contador separado.

## Acceptance

- [x] Cada pantalla core tiene resultado `OK`, `Bug` o `Pendiente humano`.
- [x] Cada bug detectado tiene ruta, impacto y verificacion.
- [x] `npm run smoke:navigation` pasa.
- [x] Consola del navegador sin errores en rutas core tras el fix de tema.

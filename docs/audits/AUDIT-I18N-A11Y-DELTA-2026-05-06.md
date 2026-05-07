# Audit i18n / Dark / A11y Delta 2026-05-06

## Summary

`T-DELTA-06` cerro la base tecnica de Phase 27: tema real con `next-themes`, navegacion localizada en sidebar, landmarks/focus en layout, controles desplegables con ARIA basico y smoke de rutas localizadas verde.

## Hallazgos

- `next-themes` estaba instalado pero no habia `ThemeProvider` activo; las clases `dark:` dependian de una clase que la app no gestionaba.
- `Sidebar` construia links sin prefijo `/{locale}`, lo que podia sacar al usuario del arbol localizado.
- `LocationSelector` y `Select` exponian dropdowns sin `aria-expanded`, `aria-controls`, `role=listbox/option` ni cierre por Escape.
- `messages/es.json` y `messages/en.json` solo cubren `Analytics`; la traduccion editorial completa sigue pendiente fuera de esta rebanada.

## Correcciones Aplicadas

- Agregado `components/theme-provider.tsx` y montado en `app/[locale]/layout.tsx`.
- Agregado toggle de tema en `Topbar` con `aria-pressed` y labels accesibles.
- Agregado `id="main-content"` y `tabIndex={-1}` al landmark principal.
- `Sidebar` ahora genera hrefs localizados y marca `aria-current="page"` en links activos.
- `LocationSelector` tiene ARIA para listbox, input etiquetado y soporte Escape.
- `Select` ya no renderiza el menu siempre abierto; usa estado interno, ARIA de listbox y cierra al seleccionar.

## Residual

- Traduccion completa de textos hardcodeados en pantallas queda como deuda editorial posterior.
- No se ejecuto Lighthouse/axe externo; la validacion automatizada disponible fue build, tests y smoke navegable.
- `T-DELTA-07` queda como siguiente foco: analytics/admin coverage.

## Verification

- [pass] `npm run typecheck`
- [pass] `npm run test --workspace=web`
- [pass] `npm run build:web`
- [pass] `npm run validate:visual`
- [pass] `npm run smoke:navigation`
- [pass] `npm run test --workspace=@inteligencia/core`

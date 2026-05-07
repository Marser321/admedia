# PHASE 27 — i18n + Dark Mode + Accessibility (a11y)

> **Estado**: 📋 candidato
> **Predecesoras**: ninguna estricta (UI puro)
> **Owner sugerido**: L1/L2 — UI mecánico
> **Decisiones referenciadas**: D-AUD (audiencia mixta — preparar para clientes en otros idiomas)

---

## 🎯 Contexto

Hoy:
- UI 100% en español hardcodeado.
- Solo light mode.
- Accesibilidad no auditada — keyboard nav incompleta, no ARIA labels en algunos botones, contrast no verificado.

Para escalar a clientes anglo / agencias con devs internacionales, necesitamos i18n. Para devs trabajando de noche, dark mode. Para WCAG compliance (requisito legal en algunos mercados), a11y.

Esta fase es 100% UI delegable a L1/L2.

---

## 📋 Microtareas

### T-27.1 [L2] — i18n infrastructure con next-intl

**Stack**: `next-intl` (estándar Next.js 15+).

**Archivos nuevos**:
- `apps/web/src/i18n.ts` — config
- `apps/web/messages/es.json` — strings español (default)
- `apps/web/messages/en.json` — placeholder inglés (vacío inicialmente)
- `apps/web/src/i18n/routing.ts` — routing localizado

**Pasos**:
1. `npm install next-intl --workspace=web`
2. Configurar middleware para detectar locale.
3. Wrappear layout con `NextIntlClientProvider`.
4. Extraer strings hardcodeados a `messages/es.json` con keys jerárquicas:
   ```json
   {
     "chat": {
       "placeholder": "Escribí tu mensaje...",
       "send": "Enviar"
     },
     "snapshots": {
       "title": "Catálogo de Snapshots",
       "deploy": "Desplegar"
     }
   }
   ```
5. Reemplazar en componentes:
   ```tsx
   const t = useTranslations("chat");
   <Input placeholder={t("placeholder")} />
   ```

**Acceptance**:
- 100% strings extraídos a JSON (validar con grep "[a-z]áéíóú" en .tsx).
- `?locale=en` cambia idioma.
- `messages/en.json` con keys idénticas (valores en inglés OK como TODO).

---

### T-27.2 [L1] — Traducción al inglés

**Archivo a editar**: `apps/web/messages/en.json`

Llenar valores en inglés a partir de `es.json`. L1 con buen inglés. ~100-200 strings.

**Acceptance**:
- Todas las keys de es.json están en en.json con valor en inglés.
- Sin "Mañana" / "Hoy" sin traducir.
- Idiomas swappeables sin missing key warnings.

---

### T-27.3 [L2] — Dark mode toggle

**Archivos**:
- `apps/web/src/components/theme-provider.tsx` (con `next-themes`)
- `apps/web/src/components/theme-toggle.tsx` (botón sun/moon en Topbar)
- Update tailwind config para `darkMode: "class"`
- Audit de componentes shadcn — la mayoría ya soporta dark, pero verificar.

**Pasos**:
1. `npm install next-themes`
2. Wrappear root layout con `ThemeProvider`.
3. Toggle en Topbar.
4. Persistir preferencia en localStorage.
5. Auditar 10 componentes principales: chat-interface, sidebar, action-log-card, snapshots cards, brain kanban, etc. Algunos pueden tener colores hardcodeados (`bg-white`) que deben usar variables (`bg-background`).

**Acceptance**:
- Toggle cambia entre light/dark sin flash.
- Todos los textos legibles (contrast > 4.5:1 en dark).
- No flicker en SSR (usar `next-themes` properly con `suppressHydrationWarning`).

---

### T-27.4 [L1] — ARIA labels y keyboard nav

**Áreas a auditar**:
- Botones con solo iconos (lucide-react sin texto) → agregar `aria-label`
- Inputs sin `<label>` → agregar
- Modals → focus trap + Escape para cerrar
- Sidebar nav → `nav role="navigation"` + `aria-current="page"` en active
- Tablas → `role="table"`, `<th>` con scope

**Tool**: usar `@axe-core/react` en dev para detectar issues automáticamente.

**Pasos**:
1. `npm install -D @axe-core/react`
2. En `apps/web/src/app/layout.tsx` (solo dev):
   ```tsx
   if (process.env.NODE_ENV === "development" && typeof window !== "undefined") {
     import("@axe-core/react").then(({ default: axe }) => axe(React, ReactDOM, 1000));
   }
   ```
3. Resolver violations que aparecen en consola.

**Acceptance**:
- 0 axe violations críticas en home, /cases, /brain, /snapshots, /settings.
- Tab navigation funciona en todas las pages (sin trap, sin skip).
- Escape cierra modals.

---

### T-27.5 [L1] — Contrast audit

Tool: usar Chrome DevTools Lighthouse Accessibility audit.

Verificar:
- Light mode: todo el texto contrast >= 4.5:1
- Dark mode: idem
- Botones disabled con contrast >= 3:1 (relajado para disabled)
- Iconos clave con etiqueta o contrast suficiente

**Componentes con riesgo común**:
- `text-muted-foreground` sobre `bg-muted`
- Badges con colores ligth (`bg-blue-50 text-blue-600`)
- Disabled states

**Acceptance**:
- Lighthouse Accessibility score >= 95 en home, /cases, /brain.
- 0 contrast violations en axe.

---

### T-27.6 [L2] — Focus styles consistentes

**Archivo a editar**: `apps/web/src/app/globals.css` (o equivalente)

Aplicar focus visible y consistente a todos los elementos interactivos:
```css
@layer base {
  :focus-visible {
    @apply outline-none ring-2 ring-ring ring-offset-2 ring-offset-background;
  }
}
```

Verificar que ningún componente removió `:focus-visible` con `outline-none` sin alternativa.

**Acceptance**:
- Tab por la app: todo elemento interactivo muestra ring visible.
- Sin outlines feos del browser default.
- Funciona en light + dark.

---

## 📦 Definition of Done

- [ ] Strings UI extraídos a `messages/es.json` y `messages/en.json`
- [ ] Locale switcher funcional (toggle EN/ES en Topbar)
- [ ] Dark mode toggle persistente
- [ ] 0 axe violations críticas en pages principales
- [ ] Lighthouse Accessibility >= 95
- [ ] Focus visible consistente
- [ ] Documentado en CONTRIBUTING.md cómo agregar strings nuevos

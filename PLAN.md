<!-- Este PLAN.md es para la App de Inteligencia GoHighLevel, no para el proyecto OpenGravity original. -->
# PLAN - App de Inteligencia para GoHighLevel

> Fuente operativa de la fase activa. Las fases historicas detalladas viven en `plans/`.
> Las decisiones de `CONTEXT.md` siguen siendo obligatorias.

---

```xml
<plan phase="robustez-2026-05-06" name="Robustez de Producto" status="active" generated="2026-05-06" owner="Codex">
  <decisions_referenced>
    <ref id="D-AUD" reason="QA debe validar audiencia interna/cliente y aislamiento por locationId." />
    <ref id="D-08" reason="Flujos core no deben romper multi-tenant." />
    <ref id="D-13" reason="Cases/learning loop dependen del cierre explicito." />
    <ref id="D-16" reason="Visual mapping y tutoriales deben seguir siendo coherentes." />
  </decisions_referenced>
  <context>
    Delta 26/27/28 cerrado con baseline verde. La consola interna V1 queda orientada a preview
    Vercel: snapshots, cases/brain/settings, webhooks cola/cron, health/admin, Phase 33 y
    generacion IA multi-proveedor para tareas de texto. Produccion sigue bloqueada hasta validar
    Vercel Protection y envs reales.
  </context>
  <tasks>
    <task id="T-ROB-01" status="done"><title>Auditar QA visual con datos reales</title></task>
    <task id="T-ROB-02" status="done"><title>Robustecer snapshots UI y flujo deploy/customize</title></task>
    <task id="T-ROB-03" status="done"><title>Robustecer cases/brain learning loop</title></task>
    <task id="T-ROB-04" status="done"><title>Robustecer settings GHL</title></task>
    <task id="T-ROB-05" status="todo"><title>Expandir traduccion editorial incremental</title></task>
    <task id="T-ROB-06" status="done"><title>Re-auditar logs residuales actuales</title></task>
    <task id="T-ROB-07" status="done"><title>Pulir heading accesible de cases</title></task>
  </tasks>
  <reference>plans/ROBUSTEZ-BACKLOG-2026-05-06.md</reference>
  <audit>docs/audits/AUDIT-ROBUSTEZ-PRODUCTO-2026-05-06.md</audit>
  <audit>docs/audits/MVP-CHECKPOINT-AUDIT-2026-05-08.md</audit>
  <audit>docs/audits/TODO-LOGS-ROBUSTEZ-2026-05-08.md</audit>
</plan>

<plan phase="delta-2026-05-06" name="Stabilization Delta" status="closed" generated="2026-05-06" owner="Codex">
  <decisions_referenced>
    <ref id="D-AUD" reason="Mantener multi-tenant y rutas localizadas consistentes." />
    <ref id="D-08" reason="RBAC y location isolation no deben romperse al estabilizar." />
  </decisions_referenced>
  <context>
    Baseline recuperado despues de detectar implementaciones parciales en Phase 26/27/28.
    El foco operativo actual es auditar lo ya construido antes de abrir nuevas features.
  </context>
  <tasks>
    <task id="T-DELTA-01" status="done"><title>Fix build syntax/imports</title></task>
    <task id="T-DELTA-02" status="done"><title>Fix test DB schema drift</title></task>
    <task id="T-DELTA-03" status="done"><title>Mock/isolate webhook route tests</title></task>
    <task id="T-DELTA-04" status="done"><title>Reconcile PLAN/STATE phase status</title></task>
    <task id="T-DELTA-05" status="done"><title>Audit Phase 26 webhooks end-to-end</title></task>
    <task id="T-DELTA-06" status="done"><title>Audit Phase 27 i18n/dark/a11y coverage</title></task>
    <task id="T-DELTA-07" status="done"><title>Audit Phase 28 analytics coverage</title></task>
    <task id="T-DELTA-08" status="done"><title>Run navigation smoke after baseline green</title></task>
  </tasks>
  <reference>plans/DELTA-BACKLOG-2026-05-06.md</reference>
  <audit>docs/audits/AUDIT-DELTA-2026-05-06.md</audit>
</plan>

<plan phase="28" name="Analytics Dashboard & Reporting" status="base closed / reporting expansion residual" generated="2026-05-06" owner="L2/L3">
  <context>
    Dashboard admin, stats/trends, filtros, empty/error states y cobertura base estan validados.
    Reporting avanzado/exportacion y QA visual con datos reales quedan como residual posterior.
  </context>
  <tasks>
    <task id="T-28.1" status="done"><title>Enhanced Analytics API (Trends &amp; Time-series)</title></task>
    <task id="T-28.2" status="done"><title>Dashboard UI Foundation (Charts setup)</title></task>
    <task id="T-28.3" status="partial"><title>Agent Effectiveness &amp; Skill Performance Reports</title></task>
    <task id="T-28.4" status="partial"><title>Business Impact Metrics (ROI)</title></task>
    <task id="T-28.5" status="done"><title>Multi-tenant filtering &amp; Date Range</title></task>
  </tasks>
  <reference>plans/PHASE-28-analytics-dashboard.md</reference>
</plan>

<plan phase="27" name="i18n + Dark Mode + Accessibility" status="base closed / editorial translation residual" generated="2026-05-06" owner="L1/L2">
  <context>
    Infraestructura i18n y rutas localizadas estabilizadas. ThemeProvider, toggle de tema,
    sidebar locale-aware y controles desplegables con ARIA basico estan validados.
    La traduccion editorial completa queda como residual posterior.
  </context>
  <tasks>
    <task id="T-27.1" status="done"><title>Infraestructura i18n con next-intl</title></task>
    <task id="T-27.2" status="todo"><title>Traduccion inicial al ingles</title></task>
    <task id="T-27.3" status="done"><title>Implementacion de Dark Mode Toggle</title></task>
    <task id="T-27.4" status="partial"><title>Audit a11y</title></task>
    <task id="T-27.5" status="partial"><title>Auditoria de contraste y estilos de focus</title></task>
  </tasks>
</plan>

<plan phase="26" name="Webhooks Inbound de GHL" status="closed / e2e local validated" generated="2026-05-06" owner="L2/L3">
  <context>
    Receiver, dispatcher, schema, handlers, retry y UI compilan. La auditoria e2e local cubre
    firma, JSON invalido, locationId/location.id, persistencia, dispatch, fallback y retry cron.
  </context>
  <tasks>
    <task id="T-26.1" status="done"><title>Receiver con verificacion de firma</title></task>
    <task id="T-26.2" status="done"><title>Schema DB webhook_event para persistencia</title></task>
    <task id="T-26.3" status="done"><title>Dispatcher por tipo de evento</title></task>
    <task id="T-26.4" status="done"><title>Handlers iniciales</title></task>
    <task id="T-26.5" status="done"><title>Retry queue cron</title></task>
    <task id="T-26.6" status="done"><title>UI /admin/webhooks</title></task>
  </tasks>
  <reference>plans/PHASE-26-webhooks-inbound.md</reference>
</plan>
```

---

## Plan archivado

- Backlog de Pulido: T-PUL-01 a T-PUL-24 completados. Ver `plans/PULIDO-BACKLOG-2026-05-06.md`.
- Fases 0 a 25: cerradas o archivadas en `plans/`.
- Fase 26: funcional, pendiente audit e2e.
- Fase 27: base tecnica cerrada; queda residual editorial de traduccion completa.
- Fase 28: base cerrada; queda residual reporting/export y QA visual con datos reales.

*La fase activa siempre vive en el primer bloque. Si abris una fase nueva sin cerrar la anterior, frena y reconcilia `STATE.md`, `PLAN.md` y el backlog operativo.*

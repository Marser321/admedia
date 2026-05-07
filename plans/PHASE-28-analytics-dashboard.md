# PHASE 28 — Analytics Dashboard & Reporting

> **Estado**: 🟢 active
> **Predecesoras**: PHASE-25 (Metrics Foundation) + PHASE-27 (i18n & Dark Mode)
> **Owner sugerido**: L2/L3
> **Decisiones referenciadas**: D-AUD (multi-tenant filtering), D-LEARN (feedback metrics)

---

## 🎯 Contexto

Hoy el sistema recolecta datos valiosos en:
- `request_metric`: Latencia y errores de API.
- `skill_usage_metric`: Qué tan bien performan las habilidades del agente.
- `auto_lesson_metric`: Precisión del loop de aprendizaje.
- `action_log`: Transparencia de ejecuciones en GHL.

Sin embargo, estos datos están fragmentados o solo disponibles en crudo para admins internos. 
La Fase 28 construye la **Capa de Inteligencia de Negocio** para:
1. **Admins internos**: Ver la salud global de la flota de agentes.
2. **Clientes (Fases futuras)**: Ver el ROI y acciones que el agente está realizando por ellos.

---

## 📋 Microtareas

### T-28.1 [L2] — Enhanced Analytics API (Trends & Time-series)

**Archivo**: `apps/web/src/app/api/admin/stats/trends/route.ts`

**Implementación**:
- Crear agregaciones por día (últimos 30 días).
- Métricas: Conversaciones activas, Skills ejecutadas, Tasa de éxito.
- Filtrado por `locationId` opcional.

**Acceptance**:
- Endpoint devuelve data estructurada para gráficos (labels: string[], datasets: number[][]).

---

### T-28.2 [L2] — Dashboard UI Foundation (Recharts/Lucide)

**Archivos**: 
- `apps/web/src/components/analytics/AnalyticsGrid.tsx`
- `apps/web/src/app/[locale]/admin/dashboard/page.tsx`

**Implementación**:
- Layout premium usando `shadcn/ui` Cards.
- Integración de `recharts` para visualización de series temporales.
- Soporte Dark Mode nativo (usando variables CSS de shadcn).

---

### T-28.3 [L2] — Agent Effectiveness & Skill Performance

**Visualización**:
- Radar chart o Bar chart con el Top 10 de skills más usadas.
- Tasa de error por skill para detectar "hallucination clusters".
- Correlación entre skill usage y reformulaciones del usuario.

---

### T-28.4 [L2] — Business Impact Reporting (ROI)

**Métricas**:
- "Acciones GHL Realizadas": Conteo de escrituras exitosas (snapshots deployed, custom fields created, contacts updated).
- "Tiempo Estimado Ahorrado": (acciones * 5 min).
- "Crecimiento de Knowledge Base": Gráfico de lecciones aprobadas vs tiempo.

---

### T-28.5 [L1] — Multi-tenant Filter & Date Range

**Implementación**:
- Selector de fecha (7d, 30d, 90d, custom).
- Buscador de subcuentas (locationId) para filtrar el dashboard.
- Persistencia de filtros en URL usando `nuqs`.

---

## 📦 Definition of Done

- [ ] API de tendencias operativa y rápida (<500ms).
- [ ] Dashboard visualmente impactante (Premium UI).
- [ ] Gráficos de efectividad de skills funcionales.
- [ ] Reporte de ROI inicial (conteo de acciones GHL).
- [ ] Filtros de fecha y locationId funcionando.
- [ ] `npm run typecheck` verde.

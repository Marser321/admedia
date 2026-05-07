# Skills Migration Status

> Estado de la arquitectura de skills del core engine.
> **Actualizado**: 2026-05-05 (post-PHASE-13/14 + Opus audit)

## Resumen ejecutivo

| Métrica | Valor |
|---|---|
| **Skills formales registradas** | **70** (todas en `allFormalSkills`) |
| **Funciones legacy en bridge** | **0** (legacy_bridge.ts y tools.ts ELIMINADOS) |
| **Estado** | ✅ Migración completa — 100% formal |

`packages/core/src/ghl/tools.ts` y `packages/core/src/skills/legacy_bridge.ts` **fueron eliminados** durante PHASE-13. Todas las funciones GHL del proyecto se acceden ahora exclusivamente vía SkillsRegistry.

## Inventario por dominio

| Dominio | Archivo | Skills | Notas |
|---|---|---|---|
| **Contactos** | `skills/ghl/contacts.ts` | search_contacts, get_contact, create_contact, update_contact, delete_contact, get_contact_history | CRUD completo + histórico |
| **Tags** | `skills/ghl/tags.ts` | list_tags, add_tags_to_contact, remove_tags_from_contact | |
| **Custom Fields** | `skills/ghl/custom_fields.ts` | list_custom_fields, create_custom_field, update_custom_field, delete_custom_field | |
| **Pipelines / Oportunidades** | `skills/ghl/pipelines.ts` | list_pipelines, search_opportunities, create_opportunity, update_opportunity, delete_opportunity | |
| **Calendarios** | `skills/ghl/calendars.ts` | list_calendars, list_calendar_events, create_appointment | |
| **Workflows** | `skills/ghl/workflows.ts` | list_workflows, add_contact_to_workflow, remove_contact_from_workflow | API GHL no soporta crear workflows (gap documentado) |
| **Forms** | `skills/ghl/forms.ts` | list_forms | API GHL no soporta crear forms (gap documentado) |
| **Knowledge Bases** | `skills/ghl/knowledge_bases.ts` | list_knowledge_bases, create_knowledge_base, add_kb_document, delete_knowledge_base | |
| **Tareas** | `skills/ghl/tasks.ts` | list_contact_tasks, create_task, update_task, delete_task | |
| **Notas** | `skills/ghl/notes.ts` | create_note | |
| **Conversaciones / Mensajería** | `skills/ghl/messaging.ts` | list_conversations, send_message, send_message_split | Split humaniza secuencias largas |
| **Usuarios** | `skills/ghl/users.ts` | list_users, assign_lead, assign_user_to_contact | |
| **Webhooks** | `skills/ghl/webhooks.ts` | list_webhooks, create_webhook, delete_webhook | |
| **Reviews** | `skills/ghl/reviews.ts` | list_reviews, send_review_request | |
| **Invoices** | `skills/ghl/invoices.ts` | list_invoices, create_invoice, get_invoices, list_subscriptions | |
| **Products** | `skills/ghl/products.ts` | list_products | |
| **Social** | `skills/ghl/social.ts` | list_social_accounts, create_social_post | |
| **Funnels** | `skills/ghl/funnels.ts` | list_funnels, list_funnel_pages, get_funnel_pages, list_links, get_links | |
| **Campaigns** | `skills/ghl/campaigns.ts` | list_campaigns | |
| **Courses** | `skills/ghl/courses.ts` | get_courses | |
| **Media** | `skills/ghl/media.ts` | list_media_library, get_media_library | |
| **Location** | `skills/ghl/location.ts` | get_location_details | |
| **Business Context** | `skills/ghl/business_context.ts` | read_business_context | Lee KNOWLEDGE.md de assets |
| **Snapshots** | `skills/snapshots/deploy.ts` | list_snapshots, deploy_snapshot | |
| **Internal — Alertas** | `skills/internal/alert.ts` | generate_alert | |
| **Internal — Arquitectura** | `skills/internal/plan_architecture.ts` | plan_architecture | Razonamiento previo a ejecución |
| **Internal — Tutoriales** | `skills/internal/tutorial.ts`, `visual_tutorial.ts` | record_ghl_tutorial, show_visual_tutorial | |
| **Orquestación** | `skills/orchestration/router.ts` | agent_router | Multi-agente (Ventas / Soporte / Estrategia) |
| **Plantilla** | `skills/ghl/_template.ts` | example_create_resource | NO usar en prod — solo referencia |

## Decisiones de diseño activas

- **D-02**: Toda invocación a la API de GHL pasa por la skill formal correspondiente. No se permite tocar `fetch` o el `GhlClient` directamente desde fuera del módulo de la skill.
- **D-08**: Cada `execute()` recibe `ctx.locationId` y debe usarlo en cada llamada GHL (no el del config global).
- **D-03 (doble confirmación)**: 25+ skills marcadas con `confirmBeforeWrite: true` (escrituras destructivas / comunicacionales).
- **Roles**: las skills de creación de webhooks/forms/snapshots requieren `requiredRole: "internal"`. El resto son `"any"` o `"client"`.

## Gaps documentados de la API de GHL

Ver [`ghl_api_gaps.md`](./ghl_api_gaps.md). Resumen:

- ❌ **No** se pueden crear workflows programáticamente → `deploy_snapshot` genera instrucciones manuales con `manualInstruction`.
- ❌ **No** se pueden crear/editar forms programáticamente → idem.
- ✅ Custom fields, tags, pipelines, KB, contactos, oportunidades, calendarios — todos crean/leen/borran sin restricciones.

## Cambios desde el último audit (2026-05-04)

- ✅ `tools.ts` eliminado (52 ToolFn legacy → 0)
- ✅ `legacy_bridge.ts` eliminado (era el wrapper transitorio)
- ✅ Skills nuevas formales: `webhooks.ts`, `business_context.ts`, `courses.ts`, `media.ts`, `location.ts`
- ✅ Skill multi-agente registrado: `agent_router` (PHASE Opus)
- ✅ Skills internal: `plan_architecture`, `alert`, `tutorial`, `visual_tutorial`
- ✅ Total skills: 24 → 70 (factor 3x)

## Convenciones que un modelo nuevo debe respetar

1. **Nombre de skill**: `snake_case` con verbo + objeto (ej: `create_contact`, `list_pipelines`).
2. **Schema zod del input** con `.describe()` en cada campo.
3. **`confirmBeforeWrite: true`** para operaciones destructivas / comunicacionales / financieras.
4. **`requiredScopes`** declarados — deben existir en `mcp_config.json`.
5. **`requiredRole`**: `"any"` para lecturas, `"internal"` para escrituras administrativas, `"client"` para autoservicio.
6. **Multi-tenant**: usar `ctx.locationId` siempre que se llame a GHL.
7. **Errores**: capturar y devolver `{ ok: false, error }` — nunca lanzar.
8. **Test smoke** asociado en `__tests__/<skill>.test.ts` con `GhlClient` mockeado.
9. **Registrar** en `skills/index.ts` (`allFormalSkills`).

Para implementar una nueva skill: copiar `skills/ghl/_template.ts` y seguir el checklist al final del archivo.

# Modelo de datos — Rubro → Automatizaciones

> Esta es la fuente de verdad del **dominio** de Inteligencia GHL. Define las entidades que el sistema manipula, sus relaciones, su ciclo de vida, y un ejemplo completo (trámites migratorios).
> Fase 1 T-1.  ·  Owner: Mario  ·  Última revisión: 2026-05-04.

## 1 · Para qué existe este documento

El sistema configura sub-cuentas GHL por rubro. Cada rubro tiene un patrón de configuración (qué custom fields, qué pipeline, qué workflows, qué forms, qué KB inicial) que el agente conoce y aplica.

Este documento define **cómo se modela ese patrón en datos**. Lo usan:

- **Fase 1** (Skills Registry): cada skill GHL opera sobre una de estas entidades.
- **Fase 3** (Learning loop): cada lección candidata se asocia a un rubro y a las entidades que tocó.
- **Fase 4** (Snapshots): el catálogo YAML serializa estas entidades para deploy automatizado.

Cualquier divergencia entre código y este documento es bug del código, no del modelo. Si el modelo necesita cambiar, se hace acá primero y se actualiza el código después.

## 2 · Entidades

### 2.1 Rubro

Un sector de negocio con un patrón de configuración GHL definido. Ej: trámites migratorios, inmobiliaria, gimnasios, reparación de crédito.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string (slug) | Identificador URL-friendly. Ej: `migratorio`, `gimnasios`. |
| `name` | string | Nombre legible. Ej: "Trámites Migratorios". |
| `description` | string | 1-3 líneas. Para qué sirve este rubro. |
| `version` | integer | Versión del template (sube cuando cambian las automatizaciones). |
| `automations[]` | Automatización[] | Las automatizaciones que componen este rubro. |
| `tags` | string[] | Tags para búsqueda. Ej: `["legal", "documentación", "internacional"]`. |

**Restricciones**:
- `id` único en el catálogo, sólo `[a-z0-9_]+`.
- Un rubro tiene **al menos 1** automatización.
- `version` se incrementa monotónicamente; ediciones menores no necesitan bump.

### 2.2 Automatización

Un patrón funcional dentro del rubro. Ej en migratorio: "Seguimiento de documentos faltantes", "Recordatorio de cita consular".

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string (slug) | Único dentro del rubro. |
| `name` | string | Nombre legible. |
| `description` | string | Qué hace y para qué. |
| `requires` | object | Recursos que esta automatización necesita: `customFields`, `tags`, `pipeline`, `workflows`, `forms`. |
| `kb_topics` | string[] | Temas que esta automatización debería responder vía RAG. |

**Restricciones**:
- Una automatización puede ser **standalone** (solo un workflow + un tag) o **compuesta** (custom fields + pipeline + workflows + form).
- `requires` referencia entidades por su `id` local del rubro (no por ID de GHL — eso se resuelve al hacer deploy).

### 2.3 CustomField

Un campo personalizado del contacto GHL.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string (slug) | Único en el rubro. |
| `label` | string | Cómo se ve en la UI de GHL. |
| `type` | enum | `TEXT \| NUMBER \| DATE \| DROPDOWN \| RADIO \| CHECKBOX \| TEXTAREA \| PHONE \| EMAIL \| FILE`. |
| `values` | string[] | Solo para `DROPDOWN`, `RADIO`, `CHECKBOX`. |
| `required` | boolean | Si el form que lo usa lo marca como obligatorio. |
| `position` | integer | Orden en el panel de contacto. |
| `description` | string | Tooltip/ayuda interno. |

**Restricciones**:
- `values` requerido si `type ∈ {DROPDOWN, RADIO, CHECKBOX}`.
- `label` único dentro del rubro (GHL no permite duplicados por location).

### 2.4 Pipeline (con Stages)

Un pipeline de oportunidades en GHL.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string (slug) | Único en el rubro. |
| `name` | string | Nombre del pipeline. Ej: "Trámites Migratorios". |
| `stages[]` | Stage[] | Etapas en orden. |

**Stage**:

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string (slug) | Único en el pipeline. |
| `name` | string | Nombre legible. |
| `position` | integer | Orden (0-indexed). |

**Restricciones**:
- Un rubro tiene **0 o 1** pipeline (multi-pipeline por rubro es out of scope hoy).
- Stages: mínimo 2, máximo 12 (limit GHL).

### 2.5 Tag

Etiqueta de contacto GHL.

| Campo | Tipo | Descripción |
|---|---|---|
| `name` | string | Nombre canónico (lowercase, kebab-case recomendado). |
| `color` | string | Hex o nombre estándar (`blue`, `green`, etc.). |
| `description` | string | Cuándo se aplica (interno). |

**Restricciones**:
- `name` único en el rubro y en la sub-cuenta GHL destino.
- Convención: `<rubro>-<estado>`. Ej: `migratorio-doc-completa`.

### 2.6 Workflow

Una automatización GHL con trigger + steps.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string (slug) | Único en el rubro. |
| `name` | string | Nombre legible. |
| `trigger` | object | Disparador. Ver [Triggers soportados](#triggers-soportados). |
| `steps[]` | Step[] | Pasos en orden. Ver [Steps soportados](#steps-soportados). |
| `enabled_by_default` | boolean | Si entra activo o pausado tras deploy. |

**Triggers soportados** (subconjunto de los que la API GHL deja crear):
- `tag_added` — `{ tag: string }`
- `tag_removed` — `{ tag: string }`
- `pipeline_stage_changed` — `{ pipelineId, stageId }`
- `form_submitted` — `{ formId }`
- `appointment_status_changed` — `{ status }`

**Steps soportados**:
- `wait` — `{ days?: number, hours?: number }`
- `send_sms` — `{ template: string }`
- `send_email` — `{ subject, template }`
- `add_tag` / `remove_tag` — `{ tag }`
- `move_pipeline_stage` — `{ pipelineId, stageId }`
- `create_task` — `{ title, dueDays }`
- `webhook` — `{ url, payload }`

> Si la API GHL no expone creación programática de workflows, los workflows del catálogo se **declaran** pero el deploy los crea como tareas manuales para el operador (con instrucciones generadas).

### 2.7 Form

Un formulario de captación GHL.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string (slug) | Único en el rubro. |
| `name` | string | Nombre del form. |
| `fields[]` | FormField[] | Campos del form. |
| `redirect_url` | string | URL post-submit (opcional). |

**FormField**:

| Campo | Tipo | Descripción |
|---|---|---|
| `name` | string | Nombre técnico. |
| `type` | enum | `text \| email \| phone \| select \| textarea \| file \| date`. |
| `from_custom_field` | string (id) | Si el campo es un CustomField, su `id`. |
| `required` | boolean | — |

**Restricciones**:
- Un form referencia custom fields existentes en el mismo rubro vía `from_custom_field`.

### 2.8 KnowledgeBase

Documentación inicial que el rubro propone para el chatbot/tutor.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | string (slug) | Único en el rubro. |
| `name` | string | Ej: "Migración - Visa de Trabajo". |
| `documents[]` | KbDocument[] | Documentos iniciales. |

**KbDocument**:

| Campo | Tipo | Descripción |
|---|---|---|
| `title` | string | — |
| `content_path` | string | Ruta relativa al markdown (relativa al YAML del snapshot). |
| `tags` | string[] | Para búsqueda. |

### 2.9 Snapshot

Empaquetado deployable de un rubro sobre una sub-cuenta. Es el **artefacto** que la skill `deploy_snapshot` aplica.

| Campo | Tipo | Descripción |
|---|---|---|
| `rubro_id` | string | El rubro del que se deriva. |
| `version` | integer | Versión del rubro snapshotado. |
| `customizations` | object | Overrides por sub-cuenta (ver §3.3). |
| `target_location_id` | string | `locationId` GHL destino. |
| `applied_at` | timestamp | Cuando se ejecutó. |
| `applied_resources` | array | IDs GHL de los recursos creados (para rollback). |

> **Importante**: el snapshot es un **derivado** del rubro. El rubro vive en el catálogo (versionado en git). El snapshot vive en la DB (instancia de aplicación).

## 3 · Relaciones

### 3.1 Diagrama de entidades

```
┌────────────────────┐
│      Rubro         │
│  (catalog/*.yaml)  │
└──────────┬─────────┘
           │ 1..N
           ▼
┌────────────────────┐         ┌──────────────────┐
│   Automatización   │────────▶│  KnowledgeBase   │
└──────────┬─────────┘   N..M  └──────────────────┘
           │ requires
           │
   ┌───────┼────────┬─────────┬─────────┐
   ▼       ▼        ▼         ▼         ▼
┌────┐ ┌──────┐ ┌─────────┐ ┌────┐ ┌─────────┐
│CF  │ │ Tag  │ │Pipeline │ │Form│ │Workflow │
│    │ │      │ │+ Stages │ │    │ │+ Steps  │
└────┘ └──────┘ └─────────┘ └────┘ └─────────┘

           ┌─────────────────────┐
           │      Snapshot       │
           │  (DB instance)      │
           │                     │
           │ rubro_id + version  │
           │ + target_location   │
           │ + customizations    │
           └─────────────────────┘
                   │ derives from
                   ▼
              [Rubro]
```

### 3.2 Cardinalidad resumida

| Origen | Relación | Destino | Notas |
|---|---|---|---|
| Rubro | 1 → N | Automatización | Mínimo 1 |
| Rubro | 0 → 1 | Pipeline | Cero permitido (rubros sin pipeline) |
| Rubro | 0 → 1 | KnowledgeBase | Cero permitido |
| Automatización | N → M | CustomField | Vía `requires.customFields[]` |
| Automatización | N → M | Tag | Vía `requires.tags[]` |
| Automatización | N → M | Workflow | Vía `requires.workflows[]` |
| Automatización | N → M | Form | Vía `requires.forms[]` |
| Form | N → M | CustomField | Vía `from_custom_field` |
| Workflow | N → 1 | Tag o Form o Pipeline | Por su `trigger` |
| Snapshot | N → 1 | Rubro | Snapshot deriva de rubro |

### 3.3 Customizations (override por sub-cuenta)

Al hacer deploy, el cliente puede personalizar el rubro sin romper el template. El override se guarda en `Snapshot.customizations`:

```yaml
customizations:
  custom_fields:
    "tipo_tramite":
      values: ["Visa de Trabajo", "Visa Estudiante", "Pasaporte"]   # cliente quitó "Ciudadanía"
  workflows:
    "recordatorio_documentos":
      enabled: false                                                  # cliente lo desactivó
  tags:
    extra:                                                            # cliente agregó tags propias
      - { name: "vip", color: "purple" }
```

**Reglas de merge**:
- Customizations sólo pueden **modificar valores** de entidades del rubro o **agregar** entidades nuevas.
- No pueden **eliminar** entidades del rubro: si el cliente no las quiere, las desactiva (`enabled: false`).
- Esto asegura que un upgrade del rubro (`version: 2`) puede aplicarse sobre snapshots viejos sin perder la personalización.

## 4 · Ciclo de vida de un Snapshot

```
[catalog/migratorio.yaml]
         │
         │  cliente abre /snapshots, selecciona "migratorio"
         ▼
   [preview UI]                                   ← Skill: deploy_snapshot (modo preview)
         │
         │  agrega customizations opcionales
         │  click "Deploy" + doble confirmación
         ▼
   [aplicación]                                   ← Skill: deploy_snapshot (modo apply)
         │  ├── crear custom fields    ← Skill: custom_fields.create
         │  ├── crear tags             ← Skill: tags.create
         │  ├── crear pipeline         ← Skill: pipelines.create
         │  ├── crear forms            ← Skill: forms.create
         │  ├── crear workflows        ← Skill: workflows.create  (o instrucciones manuales)
         │  └── poblar KB              ← Skill: knowledge_bases.create + add_doc
         │
         │  registra applied_resources (para rollback)
         ▼
   [Snapshot persistido en DB]
         │
         │  uso normal del CRM por semanas/meses
         │
         │  el cliente personaliza más (ej. agrega un workflow custom)
         ▼
   [LessonCandidate]                              ← Fase 3: agente detecta personalización
         │  human approval
         ▼
   [actualización del rubro o creación de uno nuevo]
```

### Operaciones soportadas sobre un Snapshot existente

- `redeploy(version)` — aplicar nueva versión del rubro preservando customizations.
- `rollback()` — eliminar `applied_resources` (best-effort; GHL puede no permitir todo).
- `export()` — serializar el estado actual de la sub-cuenta como un nuevo rubro candidato.

## 5 · Ejemplo completo: Trámites Migratorios

### 5.1 Rubro

```yaml
id: migratorio
name: Trámites Migratorios
description: |
  Setup CRM para agencias que asisten visas, residencias y ciudadanías.
  Optimizado para seguimiento de documentación y citas consulares.
version: 1
tags: ["legal", "documentación", "internacional"]

automations:
  - id: seguimiento_docs
    name: Seguimiento de documentos faltantes
    description: |
      Cuando un lead llega, se le marca con tag, se le envía form de onboarding,
      y se programa un recordatorio si en 3 días no completó documentación.
    requires:
      customFields: [tipo_tramite, documentos_faltantes, fecha_cita_consulado]
      tags: [lead-migratorio, doc-completa, doc-pendiente]
      forms: [onboarding_migratorio]
      workflows: [recordatorio_documentos]
    kb_topics: ["lista de documentos", "tiempos consulares"]

  - id: alerta_cita_proxima
    name: Alerta de cita consular próxima
    description: 3 días antes de la cita, recordatorio + checklist final.
    requires:
      customFields: [fecha_cita_consulado]
      tags: [esperando-consulado]
      workflows: [alerta_cita]
    kb_topics: ["preparación entrevista consular"]
```

### 5.2 Recursos (referenciados desde `requires`)

```yaml
custom_fields:
  - id: tipo_tramite
    label: Tipo de Trámite
    type: DROPDOWN
    values: ["Visa Trabajo", "Visa Estudiante", "Residencia", "Ciudadanía"]
    required: true
    position: 1

  - id: documentos_faltantes
    label: Documentos Faltantes
    type: TEXTAREA
    position: 2

  - id: fecha_cita_consulado
    label: Fecha Cita Consulado
    type: DATE
    position: 3

tags:
  - { name: lead-migratorio, color: blue, description: "Recién entró el lead" }
  - { name: doc-completa, color: green, description: "Documentación recibida y validada" }
  - { name: doc-pendiente, color: yellow, description: "Falta documentación" }
  - { name: esperando-consulado, color: orange, description: "Cita agendada, en espera" }

pipeline:
  id: tramites
  name: Trámites Migratorios
  stages:
    - { id: lead, name: "Lead nuevo", position: 0 }
    - { id: documentacion, name: "Documentación", position: 1 }
    - { id: cita_agendada, name: "Cita agendada", position: 2 }
    - { id: visa_enviada, name: "Visa enviada", position: 3 }
    - { id: aprobado, name: "Aprobado", position: 4 }
    - { id: cerrado, name: "Cerrado / Rechazado", position: 5 }

forms:
  - id: onboarding_migratorio
    name: Onboarding Migratorio
    redirect_url: "/gracias"
    fields:
      - { name: nombre, type: text, required: true }
      - { name: email, type: email, required: true }
      - { name: telefono, type: phone, required: true }
      - { name: tipo, type: select, from_custom_field: tipo_tramite, required: true }
      - { name: documentos, type: file, required: false }

workflows:
  - id: recordatorio_documentos
    name: Recordatorio documentos faltantes
    enabled_by_default: true
    trigger: { type: tag_added, tag: doc-pendiente }
    steps:
      - { type: wait, days: 3 }
      - { type: send_sms, template: "Hola {{contact.first_name}}, recordá enviarnos tu documentación pendiente para avanzar tu trámite." }
      - { type: create_task, title: "Llamar a {{contact.first_name}} - docs pendientes 3 días", dueDays: 1 }

  - id: alerta_cita
    name: Alerta cita consular próxima
    enabled_by_default: true
    trigger: { type: tag_added, tag: esperando-consulado }
    steps:
      - { type: send_email, subject: "Tu cita consular se acerca", template: "kb/migratorio/email_pre_cita.md" }

knowledge_base:
  id: migratorio_kb
  name: Migración - Conocimiento Base
  documents:
    - { title: "Lista de documentos para Visa Trabajo", content_path: "./kb/migratorio/visa_trabajo_docs.md", tags: ["docs", "trabajo"] }
    - { title: "Tiempos típicos por consulado", content_path: "./kb/migratorio/tiempos_consulados.md", tags: ["tiempos", "consulado"] }
    - { title: "Cómo prepararse para la entrevista", content_path: "./kb/migratorio/preparacion_entrevista.md", tags: ["entrevista"] }
```

### 5.3 Snapshot resultante (DB, post-deploy)

```yaml
rubro_id: migratorio
version: 1
target_location_id: "abc123def456"
applied_at: "2026-05-04T10:32:00Z"
customizations:
  custom_fields:
    tipo_tramite:
      values: ["Visa Trabajo", "Pasaporte"]   # cliente solo hace estos dos
applied_resources:
  custom_fields:
    - { local_id: tipo_tramite, ghl_id: "cf_xyz789" }
    - { local_id: documentos_faltantes, ghl_id: "cf_xyz790" }
  tags:
    - { local_id: lead-migratorio, ghl_id: "tag_a1" }
  # ... etc
```

## 6 · Decisión D-06: formato de serialización

**Decisión**: **YAML 1.2** para los rubros del catálogo, **JSON** para los snapshots persistidos en DB.

**Por qué YAML para rubros**:
- Editado por humanos (vos y el equipo van a definir/ajustar rubros).
- Soporta multiline strings (descripciones largas, contenido de plantillas).
- Comentarios (los YAML pueden tener notas para futuros editores).
- Anchors/refs reutilizables (definir un workflow una vez y referenciarlo).
- Diff-friendly en git.

**Por qué JSON para snapshots**:
- Generados por código, leídos por código.
- Persistencia en columna JSONB de Postgres (queries indexadas).
- Sin ambigüedad (YAML 1.1 tiene el "Norway problem" — `NO` se parsea como `false`).

**Mitigación de riesgos YAML**:
- Validación zod estricta al cargar cada YAML del catálogo.
- Forzar YAML 1.2 explícitamente en el parser (`yaml` package con `version: '1.2'`).
- CI lint que rechaza valores sin quote en campos string ambiguos (`name: NO` debe ser `name: "NO"`).

**Esta decisión se registra como D-06 en CONTEXT.md** al ejecutar T-2.

## 7 · Convenciones de naming

| Tipo | Formato | Ejemplo bueno | Ejemplo malo |
|---|---|---|---|
| `id` (slug) | `[a-z0-9_]+`, sin espacios | `tipo_tramite` | `Tipo Tramite` |
| `name` | Title Case, idioma del rubro | "Tipo de Trámite" | "tipo_de_tramite" |
| Tag | kebab-case con prefijo de rubro | `migratorio-doc-completa` | `MigrationDoneDocs` |
| Custom field label | Sentence case | "Documentos Faltantes" | "DOCUMENTOS_FALTANTES" |
| Workflow id | snake_case verbo + objeto | `recordatorio_documentos` | `WorkflowDocs` |

## 8 · Out of scope

Cosas que NO modela esto hoy (decidir cuando aparezcan):

- **Multi-pipeline por rubro** — un rubro = 1 pipeline máximo. Si un rubro complejo necesita varios, se separa en sub-rubros.
- **Permisos granulares por usuario GHL** — el snapshot configura recursos, no asignación a usuarios específicos del cliente.
- **Integraciones externas** (Stripe, Twilio custom) — los workflows soportan `webhook` para casos avanzados, pero la integración inicial vive en el rubro como instrucción documentada.
- **Tradução/i18n del catálogo** — un rubro está en un idioma; si se quiere bilingual, se duplica.

## 9 · Próximos pasos

- T-2 implementa el schema zod definitivo de cada entidad en `packages/core/src/snapshots/schema.ts` y registra la decisión D-06 en `CONTEXT.md`.
- T-6 (Fase 1) crea el primer YAML stub `test.yaml` siguiendo este modelo.
- Fase 4 llena el catálogo con los 4 rubros productivos: `migratorio`, `inmobiliaria`, `gimnasios`, `reparacion_credito`.

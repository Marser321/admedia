# PHASE 04 — Catálogo de Snapshots por rubro

> **Estado**: 🟢 active  ·  **Predecesora**: Fase 3.  ·  **Sucesora**: (a definir).

## Objetivo

El **acelerador comercial**: en minutos, cualquier sub-cuenta GHL queda configurada con custom fields, pipelines, tags, workflows, forms y KB inicial — todo derivado de un YAML declarativo por rubro.

Los rubros iniciales (definidos en investigaciones previas):
- Trámites migratorios
- Inmobiliaria
- Gimnasios
- Reparación de crédito

Cada deploy alimenta el learning loop (Fase 3): personalizaciones aplicadas → lección candidata.

## Decisiones referenciadas

- `D-LEARN` Cada deploy genera lección candidata.
- `D-AUD` Cliente solo puede deployar sobre su propia `locationId`.
- `D-03` Doble confirmación obligatoria (preview antes de aplicar).
- D-NN (pendiente desde Fase 1 T-1): formato Snapshot YAML/JSON.

## Resultado esperado

1. Catálogo `packages/core/src/skills/snapshots/catalog/*.yaml` con 4 rubros.
2. Skill `deploy_snapshot(name, locationId)` (esqueleto ya hecho en Fase 1 T-6) ahora con cuerpo real.
3. Vista web `/snapshots` para listar, previsualizar, disparar deploys (con doble confirmación).
4. Cada deploy:
   - Aplica todos los elementos del YAML usando las skills de Fase 1.
   - Si una skill falla, se hace rollback parcial (eliminar lo creado en este deploy).
   - Genera `LessonCandidate` con personalizaciones detectadas.

## Plantilla del YAML (propuesta)

```yaml
# packages/core/src/skills/snapshots/catalog/migratorio.yaml
name: migratorio
description: Setup CRM para agencias de trámites migratorios (visas, residencias, ciudadanía)
version: 1
authors:
  - mario@admedia
created: 2026-05-04

custom_fields:
  - name: "Tipo de Trámite"
    type: dropdown
    values: ["Visa Trabajo", "Visa Estudiante", "Residencia", "Ciudadanía"]
  - name: "Fecha Cita Consulado"
    type: date
  - name: "Documentos Faltantes"
    type: textarea

tags:
  - { name: "lead-migratorio", color: "blue" }
  - { name: "documentacion-completa", color: "green" }
  - { name: "esperando-consulado", color: "yellow" }

pipelines:
  - name: "Trámites Migratorios"
    stages:
      - "Lead nuevo"
      - "Documentación"
      - "Cita agendada"
      - "Visa enviada"
      - "Aprobado"
      - "Cerrado / Rechazado"

workflows:
  - name: "Recordatorio documentos faltantes"
    trigger: "tag added: documentacion-completa"
    steps:
      - { type: wait, days: 3 }
      - { type: send_sms, template: "Falta tu documentación para tu trámite" }

forms:
  - name: "Onboarding Migratorio"
    fields:
      - { name: "tipo_tramite", type: "select", from: "Tipo de Trámite" }
      - { name: "telefono", type: "phone" }
      - { name: "documentos", type: "file", multiple: true }

knowledge_base:
  initial_docs:
    - title: "Lista de documentos para Visa Trabajo"
      content_path: "./kb/migratorio/visa_trabajo_docs.md"
    - title: "Tiempos típicos por consulado"
      content_path: "./kb/migratorio/tiempos_consulados.md"
```

## Microtareas (esqueleto)

### Bloque A — Diseño (L3)

- **T-1 [L3]** Confirmar formato YAML (la propuesta arriba) y publicar el schema zod definitivo. Incluir el esquema en `_template.yaml` como referencia.
- **T-2 [L3]** Diseñar el motor de aplicación: orden de creación (custom_fields antes que workflows que los usan, etc.), manejo de IDs internos (¿cómo referenciar un tag recién creado en un workflow?), rollback.

### Bloque B — Motor (L2)

- **T-3 [L2]** Implementar el cuerpo real de `deploy_snapshot.ts`: parsea YAML, valida con zod, ordena dependencias, aplica usando skills.
- **T-4 [L2]** Implementar rollback parcial: si falla en el paso K, eliminar los recursos 1..K-1.
- **T-5 [L2]** Detectar personalizaciones post-deploy: comparar estado pre vs post + decisiones manuales del usuario → `LessonCandidate`.

### Bloque C — UI (L2)

- **T-6 [L2]** Página `/snapshots` con catálogo (cards por rubro).
- **T-7 [L2]** Vista de preview (lo que va a crear, antes de confirmar).
- **T-8 [L2]** Estado de deploy en vivo (progress bar — qué paso va).

### Bloque D — Catálogo (L1)

- **T-9 [L1]** Crear `migratorio.yaml` siguiendo el schema.
- **T-10 [L1]** Crear `inmobiliaria.yaml`.
- **T-11 [L1]** Crear `gimnasios.yaml`.
- **T-12 [L1]** Crear `reparacion_credito.yaml`.
- **T-13 [L1]** Para cada rubro, crear las KB iniciales en markdown (`kb/<rubro>/*.md`).
- **T-14 [L1]** Tests E2E: deploy del snapshot `test` (mínimo, definido en Fase 1 T-6) sobre sub-cuenta sandbox y verificación.

---

## Riesgos conocidos

- **Referencias entre recursos**: un workflow que referencia un tag por nombre — si el orden de creación falla, queda inconsistente. Mitigación: T-2 define resolución por nombre con fallback.
- **GHL API limita ciertos recursos** (workflows write, snapshots nativos): mitigación heredada de Fase 1 — si está bloqueado, se aplica como skill atómica + manual.
- **Rollback incompleto**: si GHL no permite eliminar un recurso recién creado, el rollback queda parcial. Mitigación: T-4 marca el deploy como `partial_failure` y el humano decide.
- **Catálogo se pudre**: rubros viejos quedan desactualizados. Mitigación: la versión del YAML + el learning loop mantienen presión sobre actualizaciones.

---

*Este archivo se completa con detalles L1/L2/L3 al cerrar Fase 3.*

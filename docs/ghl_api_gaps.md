# GHL API Gaps

> Documentación de endpoints GHL que las skills necesitan pero la API no expone (o expone parcialmente).
> Actualizado: 2026-05-04.

## Forms — Creación/edición programática

| Operación | Disponible | Workaround |
|---|---|---|
| `GET /forms` (listar) | ✅ Sí | — |
| `POST /forms` (crear) | ❌ No | Crear manualmente desde panel GHL. El snapshot genera instrucciones para el operador. |
| `PUT /forms/{id}` (editar) | ❌ No | Manual. |
| `DELETE /forms/{id}` (eliminar) | ❌ No | Manual. |

**Impacto**: La skill `deploy_snapshot` (Fase 4) no podrá crear forms programáticamente. Genera instrucciones manuales con los campos necesarios.

**Alternativa futura**: Si GHL expone estos endpoints, migrar a skill formal.

## Workflows — Creación programática

| Operación | Disponible | Workaround |
|---|---|---|
| `GET /workflows` (listar) | ✅ Sí | — |
| `POST /contacts/{id}/workflow/{id}` (agregar contacto) | ✅ Sí | — |
| `DELETE /contacts/{id}/workflow/{id}` (remover contacto) | ✅ Sí | — |
| `POST /workflows` (crear workflow completo) | ❌ No | Instrucciones manuales generadas por `deploy_snapshot`. |
| `PUT /workflows/{id}` (editar) | ❌ No | Manual. |

**Impacto**: Similar a forms. El catálogo de rubros **declara** workflows pero el deploy los crea como tareas manuales.

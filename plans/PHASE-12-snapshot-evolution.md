# Fase 12 — Evolución y Profundidad de Snapshots

## 🎯 Objetivo
Transformar el catálogo de Snapshots de una librería estática en un sistema dinámico y editable. Permitir que el equipo de AD Media y los usuarios puedan refinar las configuraciones, inyectar nuevos disparadores y campos, y asegurar que cada despliegue sea de valor incremental.

## 🛠️ Tareas Críticas [L3 - Para Opus]

### 1. Sistema de Edición de Snapshots (UI & Core)
- **Desafío**: Implementar una interfaz de edición que permita modificar el YAML/JSON del snapshot antes del despliegue.
- **Detalle**: Crear el componente `SnapshotEditor` con validación de schema en tiempo real.
- **Persistencia**: Permitir guardar "Versiones Personalizadas" de snapshots base en la base de datos local.

### 2. Auditoría de Capacidades MCP / GHL
- **Desafío**: Garantizar que el 100% de las funciones expuestas en el MCP (Mapping Control Protocol) sean operativas.
- **Detalle**: Ejecutar un ciclo de validación (`Smoke Test`) sobre las funciones de:
  - Creación de Custom Fields dinámicos.
  - Inyección de Workflows con disparadores condicionales.
  - Mapeo de Pipelines multi-etapa.
- **Resultado**: Reporte de estado de salud de las herramientas GHL integradas.

### 3. Enriquecimiento Dinámico (Feedback Loop)
- **Desafío**: Permitir que el agente sugiera "Mejoras al Snapshot" basándose en la conversación actual.
- **Detalle**: Si el usuario pide una variación de una automatización, el agente debe poder proponer: "¿Quieres guardar esta variación como una nueva configuración en el snapshot?"

## 📦 Deliverables
- [ ] Módulo de edición de Snapshots funcional en `/snapshots/[id]/edit`.
- [ ] Soporte para "Configuraciones Extendidas" (inyectar campos extra).
- [ ] Dashboard de salud de herramientas GHL.

## ⚠️ Restricciones
- No romper la compatibilidad con el rollback de OpenGravity.
- Mantener el aislamiento por `locationId`.
- Priorizar funcionalidad sobre estética visual (mapeo visual pospuesto).

---
*Este documento guía la ejecución de Opus para la fase de refinamiento profundo.*

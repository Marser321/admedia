# UI-SPEC — Deep Features (Fase 9)

Este documento define el estándar visual y de interacción para las funcionalidades de operación profunda. Opus debe seguir estas reglas para mantener la coherencia con el ADN de Inteligencia CRM.

## 1 · Tokens de Diseño (Evolución)

| Elemento | Token / Valor | Uso |
|---|---|---|
| **Background Principal** | `slate-50` / `white` | Áreas de trabajo limpias. |
| **Bordes / Separadores** | `slate-200/60` | Divisiones sutiles. |
| **Acento Primario** | `indigo-600` | Botones de acción, estados activos. |
| **Acento Alerta** | `amber-500` | Transparencia de procesos (Action Logs). |
| **Acento Éxito** | `green-600` | Lecciones aprobadas, deploys exitosos. |
| **Tipografía** | `Inter` (Sans) | Lectura técnica clara. |
| **Radio de Borde** | `0.75rem` (rounded-xl) | Contenedores y cards. |

## 2 · Patrones de Navegación

### 2.1 · Global Location Selector (Foundation)
- **Ubicación**: Navbar superior (derecha).
- **Comportamiento**: Dropdown con búsqueda para seleccionar la `locationId` activa.
- **Feedback**: Al cambiar, un `toast` debe confirmar el cambio de contexto y disparar un refresh de los datos dependientes.

### 2.2 · Tableros de Operación (The "Inspector" Vibe)
- Uso intensivo de `Tabs` de Shadcn para separar incumbencias (Overview, Data, Logs).
- Las tablas deben ser `sticky-header` para manejar listas largas de recursos GHL.
- **Empty States**: Siempre incluir una ilustración mínima o un `InfoIcon` con texto explicativo cuando no hay datos.

## 3 · Componentes Específicos para Opus

### 3.1 · Action Log Terminal (The Console)
- Fondo `slate-950`, texto `slate-300`.
- Syntax highlighting para fragmentos JSON de la API de GHL.
- Status badges: `GET` (blue), `POST` (green), `PATCH` (amber), `DELETE` (red).

### 3.2 · Lesson Card (Brain V2)
- Header con `concept` y `confidence score`.
- Cuerpo con `problem` (bold) y `solution` (italic).
- Footer con meta-tags (nicho, fecha) y botones de acción rápida.

## 4 · Reglas de Animación (Motion Polish)
- **Entrance**: `initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}`.
- **Hover**: Escala sutil `1.01` en tarjetas de snapshots/lecciones.
- **Transitions**: `layout` transition de Framer Motion al filtrar o mover lecciones en el Kanban.

---

*Este documento es la ley visual para la Fase 9. Cualquier componente nuevo que no respete estos tokens será rechazado por la pasada 2 de vibe-design-pipeline.*

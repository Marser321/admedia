# BLUEPRINT — Arquitectura de Operación Profunda (Opus Context)

Este documento contiene el contexto especializado y las directrices arquitectónicas para la implementación de las funciones L3 de la Fase 9.

## 1 · Aislamiento Multi-tenant (D-08 Refined)

Para asegurar que el agente no mezcle datos entre clientes, Opus debe seguir este flujo:

1.  **Session-bound Location**: El `locationId` debe persistirse en la sesión del usuario (Auth.js JWT/Session).
2.  **Context Provider**: En el frontend, `SessionContext` (o un `LocationProvider`) expone el `currentLocationId`.
3.  **Skill Dispatching**: Toda llamada al `@inteligencia/core` desde las API Routes debe inyectar el `locationId` extraído de la sesión, NUNCA del cuerpo del POST del cliente para evitar spoofing.

```typescript
// Ejemplo de patrón seguro para Opus
export async function POST(req: Request) {
  const session = await auth();
  const locationId = session.user.locationId; // Verificado
  // ... resto de la lógica
}
```

## 2 · Ciclo Ouroboros V2 (The Learning Loop)

El "Cerebro" no es solo una base de datos, es un sistema de refinamiento:

### 2.1 · Extracción de Lecciones (D-14)
- Opus debe implementar el handler que dispara Gemini para resumir una conversación exitosa.
- **Input**: Conversación JSON completa.
- **Output**: Objeto `LessonCandidate` validado con Zod.

### 2.2 · RAG Proactivo
- Cuando el usuario hace una pregunta en el chat, el sistema debe buscar en `lessons_approved` usando embeddings de Gemini (`text-embedding-004`).
- Opus debe asegurar que los resultados del RAG se inyecten en el system prompt del agente como "Patrones de éxito verificados para este nicho".

## 3 · Configuración de Snapshots (The "Inspector" Engine)

El inspector de snapshots que he iniciado debe evolucionar a un sistema de **mapeo dinámico**:

1.  **Discovery**: Antes de aplicar un snapshot, Opus debe implementar una función que verifique qué recursos YA existen en la sub-cuenta de GHL (ej: ¿ya existe el pipeline "Ventas"?).
2.  **Conflict Resolution**: Si hay colisión, la UI debe mostrar una advertencia y permitir al usuario elegir entre "Saltar", "Sobrescribir" o "Renombrar".

## 4 · Action Logs (Transparency Engine)

La "Consola" en el chat debe alimentarse de un stream de eventos desde el core.
- Cada vez que una `Skill` hace un `fetch` a la API de GHL, debe emitir un evento `SKILL_CALL_STARTED` y `SKILL_CALL_COMPLETED`.
- La UI debe capturar estos eventos y renderizarlos en tiempo real.

---

*Opus: Tu misión es tomar estos planos y construir la lógica pesada. He dejado los esqueletos de UI y los endpoints de API listos para que te enfoques en la inteligencia y la robustez del sistema.*

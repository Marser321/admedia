# Guía de Contribución — Inteligencia GHL

¡Bienvenido! Esta guía te ayudará a extender las capacidades del agente de forma segura y consistente.

## 🛠️ Cómo agregar una Skill nueva

1. **Usa el Template**: Copia `packages/core/src/skills/ghl/_template.ts`.
2. **Define la Skill**:
   - `name`: Nombre descriptivo en snake_case.
   - `description`: Guía clara para que el LLM sepa cuándo usarla.
   - `inputSchema`: Schema Zod estricto.
   - `requiredScopes`: Lista de permisos GHL (ej: `contacts.write`).
3. **Implementa `execute`**: Usa el `GhlClient` pasado en `deps` para realizar las llamadas.
4. **Registra**: Añade tu skill al array `allFormalSkills` en `packages/core/src/skills/index.ts`.
5. **Test**: Crea un test en `__tests__` simulando la respuesta de GHL.

## 📦 Cómo agregar un Snapshot de Negocio

Los snapshots permiten al agente configurar cuentas GHL enteras por industria.
1. Crea un archivo YAML en `packages/core/src/skills/snapshots/catalog/<industria>.yaml`.
2. Define `pipelines`, `customFields` y `workflows`.
3. Valida la estructura corriendo el script de validación visual.

## 🏗️ Guía de Estilo
- **TypeScript estricto**: Prohibido el uso de `any` o `@ts-ignore`.
- **Componentes Pequeños**: Los componentes de UI en `apps/web` no deben superar las 250 líneas.
- **Idiomas**:
  - Código y logs internos: Inglés.
  - Interfaz de usuario y respuestas del agente: Español.

## 🧪 Testing
Antes de enviar un PR, asegúrate de que todo está verde:
```bash
npm run typecheck
npm test
```

## 🔄 Proceso de Pull Request
1. Crea una rama descriptiva (`feature/nueva-skill`).
2. Sigue el template de PR pre-rellenado.
3. Asegúrate de referenciar la decisión arquitectónica (`D-NN`) si tu cambio altera el flujo base.

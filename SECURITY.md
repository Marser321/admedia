# Política y Modelo de Seguridad — Inteligencia GHL

Este documento describe las medidas de seguridad implementadas para proteger los datos de AD Media Solution y sus clientes.

## 🛡️ Modelo de Amenazas y Mitigaciones

### 1. Aislamiento Multi-Tenant (D-08)
- **Amenaza**: Un cliente intenta acceder a conversaciones o datos GHL de otra sub-cuenta.
- **Mitigación**: Cada query a la base de datos filtra estrictamente por `locationId`. El `SessionContext` del agente se inicializa con el `locationId` verificado del token JWT.
- **Código**: Ver `apps/web/src/lib/auth-guard.ts` y `packages/core/src/skills/registry.ts`.

### 2. Protección de Secretos (Encryption at Rest)
- **Amenaza**: Acceso no autorizado a la base de datos expone tokens de acceso de clientes.
- **Mitigación**: Todos los tokens de GoHighLevel se encriptan usando **AES-256-GCM** antes de guardarse. La llave de encriptación reside fuera de la base de datos (Environment Variables).
- **Código**: Ver `apps/web/src/lib/crypto.ts`.

### 3. Inyección de Prompts y Abuso de Tools
- **Amenaza**: Un usuario manipula el chat para ejecutar acciones no permitidas en GHL.
- **Mitigación**: 
  - Validación de Schemas (Zod) en cada skill.
  - Verificación de **Scopes** en runtime: el agente no puede ejecutar una skill si el token del usuario no tiene el permiso necesario.
  - Doble Confirmación Humana para acciones de escritura.

### 4. Supply Chain Security
- **Mitigación**: Auditorías semanales automáticas vía GitHub Actions (`npm audit`) y Dependabot para parches de seguridad.

## 🔐 Datos Almacenados
- **Usuarios**: Nombre, Email (PII mínima).
- **Tokens GHL**: Encriptados.
- **Logs de Acciones**: Metadatos técnicos de las llamadas (no contenido sensible).
- **Conversaciones**: Historial de chat para contexto del agente.

> [!NOTE]
> **No guardamos** la base de datos de contactos de tus clientes. Los datos de GHL se consultan "on-demand" y se procesan en memoria para la respuesta inmediata del agente.

## 🚨 Reportar Vulnerabilidades
Si encuentras un fallo de seguridad, por favor no abras un issue público. Envía un correo a:
`security@admedia.example` (Mario a confirmar)

SLA de respuesta: 24-48 horas para triaje inicial.

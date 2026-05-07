# Guía de Monitoreo de Uptime y Salud

Para garantizar que la App de Inteligencia esté siempre operativa, disponemos de dos niveles de monitoreo:

## 1. Liveness Check (`/api/health`)

Este endpoint indica si el proceso está vivo y tiene acceso a la infraestructura básica.

- **URL**: `https://tu-dominio.com/api/health`
- **Uso**: Monitoreo de uptime externo (BetterStack, UptimeRobot).
- **Checks**:
  - **Base de Datos**: Conectividad y respuesta mínima de la tabla de usuarios.
  - **Memoria**: Uso de heap del servidor (Warning si > 95%).
- **Comportamiento**: Devuelve `200 OK` si la DB responde. La memoria alta genera un `warning` pero **no** invalida el status 200 (evita falsos positivos de caída total).

## 2. Readiness Check (`/api/ready`)

Este endpoint indica si la aplicación tiene todas sus capacidades externas configuradas y listas para operar.

- **URL**: `https://tu-dominio.com/api/ready`
- **Uso**: Verificación post-deploy, CI gates, y estado de salud interno para administradores.
- **Checks**:
  - Todo lo de `/api/health`.
  - **Gemini (IA)**: Presencia de `GEMINI_API_KEYS`.
  - **GoHighLevel (CRM)**: Presencia de `GHL_API_KEY` y `GHL_LOCATION_ID`.
- **Comportamiento**: Devuelve `200 OK` solo si las integraciones críticas están configuradas. Devuelve `503 Service Unavailable` si falta alguna llave maestra.

## Configuración Recomendada

### Alertas de Uptime (P0)
Configura tu monitor de uptime (ej. BetterStack) apuntando a `/api/health`. Una respuesta distinta a 200 indica que el servicio está caído o la base de datos es inaccesible.

### Alertas de Configuración (P1)
Usa `/api/ready` para asegurar que el sistema no solo está vivo, sino que puede ejecutar tareas de IA. Si `/api/health` es OK pero `/api/ready` es 503, significa que hay un error en las variables de entorno o credenciales.

### Memoria y Performance
Ambos endpoints reportan el uso de memoria en el campo `checks.memory.detail`.
- Si el ratio `heapUsed / heapTotal` supera el **0.95**, el sistema marcará el check como `warning`.
- Esto no tira abajo el liveness, pero es una señal para que el equipo técnico revise fugas de memoria o escale recursos.

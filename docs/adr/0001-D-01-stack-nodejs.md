# 0001 — D-01: Stack Node.js / TypeScript Moderno

## Status
Accepted

## Context
Necesitamos una base tecnológica que sea rápida de desarrollar, altamente tipada (para facilitar el trabajo de agentes de IA) y con un ecosistema maduro para integraciones GHL.

## Decision
Elegimos un monorepo basado en:
- **Node.js 20+** y **TypeScript** como lenguaje único.
- **Next.js** para la aplicación web y APIs.
- **SQLite/Drizzle** para persistencia local rápida y **Postgres** para producción.
- **Gemini SDK** para la orquestación de IA.

## Consequences
- **Positivas**: Compartición de tipos entre core y apps, despliegue sencillo en Vercel, excelente soporte de herramientas de IA.
- **Negativas**: Necesidad de gestionar dependencias en monorepo (usamos npm workspaces).
- **Neutrales**: Curva de aprendizaje inicial para Drizzle vs Prisma.

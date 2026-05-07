# Inteligencia GHL — Plataforma de IA para GoHighLevel

![Status](https://img.shields.io/badge/status-active-brightgreen)
![Version](https://img.shields.io/badge/version-0.1.0-blue)
![License](https://img.shields.io/badge/license-private-red)

**Inteligencia GHL** es el cerebro operativo de **AD Media Solution**. Una plataforma externa diseñada para acelerar la configuración, tutoría y operación de CRMs basados en GoHighLevel mediante agentes de IA autónomos y un motor de snapshots modular.

## 🎯 ¿Qué es?
La plataforma permite a AD Media ofrecer autoservicio a sus clientes mediante una IA que:
1. **Configura**: Implementa pipelines, workflows y campos personalizados en segundos.
2. **Enseña**: Actúa como un tutor experto sobre la sub-cuenta GHL del cliente.
3. **Evoluciona**: Aprende de cada interacción mediante el ciclo **Uroboros** (auto-mejora de prompts y detección de gaps).

## 🚀 Quickstart (Local)

```bash
# 1. Clonar e instalar
git clone <tu-repo>
cd app_inteligencia
npm install

# 2. Configurar entorno
cp apps/web/.env.example apps/web/.env
# Edita apps/web/.env con tus API Keys (Gemini + GHL)

# 3. Inicializar DB (SQLite para desarrollo)
npm run db:push --workspace=web
npm run db:seed --workspace=web

# 4. Lanzar servidor de desarrollo
npm run dev --workspace=web
# → Abre http://localhost:3000
```

## 🏗️ Arquitectura
El sistema es un monorepo modular diseñado para separar la lógica de inteligencia del transporte (Web/Telegram).

```text
[Cliente Web / Telegram] <──> [API Routes / Adapter]
                                    │
                                [Core Engine] <──> [Gemini Pro / Flash]
                                    │
                                [Skills Registry] <──> [GoHighLevel API]
                                    │
                                [Lesson Store] <──> [SQLite / pgvector]
```

## 🛠️ Stack Tecnológico
- **Frontend**: Next.js 16 (App Router), Tailwind CSS v4, shadcn/ui.
- **Backend**: Drizzle ORM, Better Auth / NextAuth.
- **Inteligencia**: Google Gemini 2.5 Flash, function calling avanzado.
- **Base de Datos**: SQLite (Dev) / Postgres con pgvector (Producción).

## 📂 Estructura del Repositorio
- `apps/web/`: Aplicación principal Next.js (Dashboard administrativo y chat).
- `packages/core/`: Motor central de inteligencia, clientes API y lógica de skills.
- `packages/telegram-adapter/`: Bridge para consumir la IA desde bots de Telegram.
- `assets/agent/`: "Alma" del agente (`SOUL.md`, `GLOBAL_RULES.md`).
- `plans/`: Documentación detallada de las 25+ fases de desarrollo.

## 🤝 Cómo trabajar aquí
- **Si eres humano**: Lee [AGENTS.md](./AGENTS.md) en la raíz para entender la filosofía GSD.
- **Si eres un LLM**: Lee `AGENTS.md` y luego `app_inteligencia/CONTEXT.md`.
- **Contribuciones**: Lee [CONTRIBUTING.md](./CONTRIBUTING.md).
- **Despliegue**: Lee [DEPLOYMENT.md](./DEPLOYMENT.md).

---
© 2026 AD Media Solution. Todos los derechos reservados.

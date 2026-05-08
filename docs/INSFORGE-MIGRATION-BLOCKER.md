# InsForge Migration Status

La migracion a InsForge esta aprobada como direccion de producto. El MCP quedo disponible en Codex mediante fallback stdio local usando `@insforge/mcp@latest`.

`AGENTS.md` exige consultar `fetch-docs` o `fetch-sdk-docs` antes de escribir o editar cualquier integracion InsForge. Esa secuencia ya fue cumplida con `fetch-docs("instructions")`, `auth-sdk`, `db-sdk`, `storage-sdk`, `functions-sdk`, `ai-integration-sdk` y `deployment`.

## Configuracion local Codex

- `~/.codex/config.toml` registra `mcp_servers.insforge` como stdio.
- La API key no esta hardcodeada en `config.toml`; se lee desde variables de usuario Windows.
- Despues de reiniciar Codex Desktop, `tool_search` deberia exponer las tools InsForge directamente.

## Estado backend

- Backend base URL: configurado en variables locales de usuario.
- Metadata inicial: backend existente, auth habilitado, sin tablas previas.
- Tablas productivas minimas creadas: `profiles`, `conversations`, `messages`, `lessons`, `action_logs`, `custom_snapshots`, `snapshot_deployments`, `webhook_events`, `auto_lesson_metrics`, `skill_suggestions`, `prompt_versions`, `learning_proposals`, `skill_usage_metrics`, `security_events`, `request_metrics`, `snapshot_drafts`.

## Pendiente

1. Configurar `NEXT_PUBLIC_INSFORGE_BASE_URL` y `NEXT_PUBLIC_INSFORGE_ANON_KEY` en Vercel Preview/Production.
2. Activar `AUTH_BACKEND=insforge` solo cuando login UI y cookies/sesion InsForge esten completas.
3. Migrar rutas desde Drizzle a repositorios `src/lib/data`.
4. Retirar Drizzle, SQLite, Postgres local y NextAuth cuando todas las rutas usen repositorios InsForge.

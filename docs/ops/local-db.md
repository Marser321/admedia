# Local DB Recovery

## Contexto

La app usa SQLite local en `apps/web/sqlite.db`. Si esa DB viene de una fase anterior, puede faltarle tablas agregadas despues, por ejemplo:

- `auto_lesson_metric`
- `skill_suggestion`
- `security_event`
- `request_metric`

Desde 2026-05-06, `apps/web/src/lib/db/index.ts` ejecuta `ensureAppSchema()` al inicializar la DB y crea esas tablas de forma idempotente, sin borrar datos.

## Recuperacion Rapida

Desde la raiz del monorepo:

```bash
npx tsx -e "import './apps/web/src/lib/db/index.ts'; console.log('schema ensured')"
```

Verificacion:

```bash
cd apps/web
npm run dev
```

Luego revisar:

- `/api/lessons`
- `/api/admin/auto-lesson-precision`
- `/api/admin/skill-gaps`
- `/api/admin/security`

Todas deben responder `200` con datos o listas vacias, no `500`.

## Nota

`npm run db:push --workspace=web` sigue siendo el flujo completo de Drizzle. `ensureAppSchema()` existe como red de seguridad para DBs locales viejas y entornos dev, no como reemplazo de migraciones formales de produccion.


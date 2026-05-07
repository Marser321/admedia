/**
 * SQLite FTS5 implementation of LessonStore.
 *
 * Usa full-text search nativo de SQLite para búsqueda por relevancia textual.
 * Para desarrollo local — en prod se usa pgvector (store-pgvector.ts).
 *
 * D-11: FTS5 es BM25 ranking, no semántico. Suficiente para prototyping.
 */

import type {
  LessonStore,
  LessonCandidate,
  LessonApproved,
  LessonSearchResult,
  LessonSearchContext,
  LessonVisibility,
} from "./types.js";

/**
 * Sanitiza una query para FTS5 — previene inyección de operadores.
 *
 * FTS5 tiene sintaxis especial: AND, OR, NOT, NEAR, *, "..." que pueden
 * causar errores o resultados inesperados si se usan directamente.
 * Esta función extrae solo las palabras alfanuméricas y las une con espacios
 * (FTS5 las trata como AND implícito).
 */
function sanitizeFts5Query(raw: string): string {
  // Extract only word characters (alphanumeric + unicode letters)
  const tokens = raw
    .replace(/[^\p{L}\p{N}\s]/gu, " ") // Remove non-word chars
    .split(/\s+/)
    .filter((t) => t.length > 1); // Skip single-char tokens

  if (tokens.length === 0) return "";

  // Wrap each token in double quotes to prevent FTS5 operator interpretation
  return tokens.map((t) => `"${t}"`).join(" ");
}

/**
 * Crea un LessonStore basado en SQLite FTS5.
 *
 * @param db - instancia de better-sqlite3 Database
 */
export function createFtsLessonStore(db: any): LessonStore {
  // Ensure tables exist
  db.exec(`
    CREATE TABLE IF NOT EXISTS lesson_candidate (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      location_id TEXT NOT NULL,
      title TEXT NOT NULL,
      problem TEXT NOT NULL,
      context TEXT DEFAULT '',
      steps_applied TEXT DEFAULT '[]',
      skills_used TEXT DEFAULT '[]',
      outcome TEXT DEFAULT '',
      risks TEXT DEFAULT '',
      tags TEXT DEFAULT '[]',
      status TEXT DEFAULT 'pending',
      visibility TEXT DEFAULT 'cross-tenant',
      version INTEGER DEFAULT 1,
      superseded_by TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lesson_approved (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      location_id TEXT NOT NULL,
      title TEXT NOT NULL,
      problem TEXT NOT NULL,
      context TEXT DEFAULT '',
      steps_applied TEXT DEFAULT '[]',
      skills_used TEXT DEFAULT '[]',
      outcome TEXT DEFAULT '',
      risks TEXT DEFAULT '',
      tags TEXT DEFAULT '[]',
      visibility TEXT DEFAULT 'cross-tenant',
      version INTEGER DEFAULT 1,
      superseded_by TEXT,
      approved_by TEXT NOT NULL,
      approved_at INTEGER NOT NULL,
      edited_content TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS lesson_fts USING fts5(
      id UNINDEXED,
      title,
      problem,
      context,
      outcome,
      tags,
      edited_content,
      content='lesson_approved',
      content_rowid='rowid'
    );
  `);

  function generateId(): string {
    return crypto.randomUUID();
  }

  const store: LessonStore = {
    async insertCandidate(data) {
      const id = generateId();
      const now = Date.now();
      db.prepare(`
        INSERT INTO lesson_candidate (id, conversation_id, location_id, title, problem, context, steps_applied, skills_used, outcome, risks, tags, status, visibility, version, superseded_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, data.conversationId, data.locationId, data.title, data.problem, data.context,
        JSON.stringify(data.stepsApplied), JSON.stringify(data.skillsUsed),
        data.outcome, data.risks, JSON.stringify(data.tags),
        data.status, data.visibility, data.version, data.supersededBy, now
      );
      return { ...data, id, createdAt: new Date(now) } as LessonCandidate;
    },

    async getCandidate(id) {
      const row = db.prepare("SELECT * FROM lesson_candidate WHERE id = ?").get(id);
      return row ? rowToCandidate(row) : null;
    },

    async listPending(filters) {
      let sql = "SELECT * FROM lesson_candidate WHERE status = 'pending'";
      const params: string[] = [];
      if (filters?.locationId) {
        sql += " AND location_id = ?";
        params.push(filters.locationId);
      }
      sql += " ORDER BY created_at DESC";
      const rows = db.prepare(sql).all(...params);
      return rows.map(rowToCandidate);
    },

    async approve(id, approvedBy, editedContent, visibility) {
      const candidate = await store.getCandidate(id);
      if (!candidate) throw new Error(`Lesson ${id} not found`);

      const now = Date.now();
      const approvedId = generateId();

      db.prepare(`
        INSERT INTO lesson_approved (id, conversation_id, location_id, title, problem, context, steps_applied, skills_used, outcome, risks, tags, visibility, version, superseded_by, approved_by, approved_at, edited_content, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        approvedId, candidate.conversationId, candidate.locationId,
        candidate.title, candidate.problem, candidate.context,
        JSON.stringify(candidate.stepsApplied), JSON.stringify(candidate.skillsUsed),
        candidate.outcome, candidate.risks, JSON.stringify(candidate.tags),
        visibility, candidate.version, candidate.supersededBy,
        approvedBy, now, editedContent, Date.now()
      );

      // Index in FTS5
      const rowid = db.prepare("SELECT rowid FROM lesson_approved WHERE id = ?").get(approvedId)?.rowid;
      if (rowid) {
        db.prepare(`
          INSERT INTO lesson_fts (rowid, id, title, problem, context, outcome, tags, edited_content)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(rowid, approvedId, candidate.title, candidate.problem, candidate.context, candidate.outcome, JSON.stringify(candidate.tags), editedContent);
      }

      // Update candidate status
      db.prepare("UPDATE lesson_candidate SET status = 'approved' WHERE id = ?").run(id);

      return {
        ...candidate,
        id: approvedId,
        status: "approved" as const,
        visibility,
        approvedBy,
        approvedAt: new Date(now),
        editedContent,
        embedding: null,
      };
    },

    async reject(id) {
      db.prepare("UPDATE lesson_candidate SET status = 'rejected' WHERE id = ?").run(id);
    },

    async search(query, ctx, topK = 3) {
      // Sanitize FTS5 query: escape special characters and wrap tokens in quotes
      // FTS5 operators like AND, OR, NOT, NEAR, *, " can cause injection
      const sanitizedQuery = sanitizeFts5Query(query);
      if (!sanitizedQuery) return []; // Empty query after sanitization

      // FTS5 search with BM25 ranking
      let sql = `
        SELECT la.*, rank
        FROM lesson_fts
        JOIN lesson_approved la ON lesson_fts.id = la.id
        WHERE lesson_fts MATCH ?
      `;
      const params: (string | number)[] = [sanitizedQuery];

      // Tenant filtering (D-08)
      if (ctx.role === "client") {
        sql += " AND (la.visibility = 'cross-tenant' OR la.location_id = ?)";
        params.push(ctx.locationId);
      }
      // internals see everything

      sql += " ORDER BY rank LIMIT ?";
      params.push(topK);

      try {
        const rows = db.prepare(sql).all(...params);
        return rows.map((row: any) => ({
          lesson: rowToApproved(row),
          score: Math.abs(row.rank || 0),
        }));
      } catch {
        // FTS5 can throw on invalid query syntax
        return [];
      }
    },

    async getApproved(id) {
      const row = db.prepare("SELECT * FROM lesson_approved WHERE id = ?").get(id);
      return row ? rowToApproved(row) : null;
    },
  };

  return store;
}

// ── Helpers ─────────────────────────────────────────────────

function rowToCandidate(row: any): LessonCandidate {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    locationId: row.location_id,
    title: row.title,
    problem: row.problem,
    context: row.context || "",
    stepsApplied: JSON.parse(row.steps_applied || "[]"),
    skillsUsed: JSON.parse(row.skills_used || "[]"),
    outcome: row.outcome || "",
    risks: row.risks || "",
    tags: JSON.parse(row.tags || "[]"),
    status: row.status,
    visibility: row.visibility || "cross-tenant",
    version: row.version || 1,
    supersededBy: row.superseded_by || null,
    createdAt: new Date(row.created_at),
  };
}

function rowToApproved(row: any): LessonApproved {
  return {
    ...rowToCandidate(row),
    status: "approved",
    approvedBy: row.approved_by,
    approvedAt: new Date(row.approved_at),
    editedContent: row.edited_content || "",
    embedding: null,
  };
}

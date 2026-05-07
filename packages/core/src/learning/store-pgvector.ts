/**
 * Postgres + pgvector implementation of LessonStore.
 *
 * Usa búsqueda vectorial semántica para encontrar lecciones relevantes.
 * Requiere la extensión 'vector' instalada en Postgres.
 */

import pkg, { type Pool as PgPool } from "pg";
const { Pool } = pkg;
import type {
  LessonStore,
  LessonCandidate,
  LessonApproved,
} from "./types.js";
import type { EmbeddingProvider } from "./embeddings.js";

export interface PgVectorStoreOptions {
  connectionString: string;
  embeddingProvider: EmbeddingProvider;
}

/**
 * Shape de fila SQL para `lesson_candidate`. Acopla 1:1 al schema definido
 * por la migración Postgres. Si cambia la tabla, actualizar acá también.
 */
interface LessonCandidateRow {
  id: string;
  conversation_id: string;
  location_id: string;
  title: string;
  problem: string;
  context: string | null;
  steps_applied: string[] | null;
  skills_used: string[] | null;
  outcome: string | null;
  risks: string | null;
  tags: string[] | null;
  status: "pending" | "approved" | "rejected";
  visibility: "private" | "cross-tenant" | null;
  version: number | null;
  superseded_by: string | null;
  created_at: string;
}

/**
 * Shape de fila SQL para `lesson_approved`. Extiende los campos del candidate
 * con los específicos de la aprobación.
 */
interface LessonApprovedRow extends LessonCandidateRow {
  approved_by: string;
  approved_at: string;
  edited_content: string | null;
  embedding: string | null;
  /** Distancia coseno cuando viene de un ORDER BY embedding <=> $query. */
  distance?: number;
}

/** Para que TS sepa que el caller puede cerrar el pool del store. */
export interface PgVectorLessonStore extends LessonStore {
  /** Cierra el pool de conexiones. Llamar antes de shutdown del proceso. */
  close(): Promise<void>;
}

export function createPgVectorLessonStore(opts: PgVectorStoreOptions): PgVectorLessonStore {
  const pool: PgPool = new Pool({
    connectionString: opts.connectionString,
    ssl: opts.connectionString.includes("neon.tech") ? { rejectUnauthorized: false } : false,
  });

  const { embeddingProvider } = opts;

  // Helpers para conversión de tipos
  function rowToCandidate(row: LessonCandidateRow): LessonCandidate {
    return {
      id: row.id,
      conversationId: row.conversation_id,
      locationId: row.location_id,
      title: row.title,
      problem: row.problem,
      context: row.context || "",
      stepsApplied: row.steps_applied || [],
      skillsUsed: row.skills_used || [],
      outcome: row.outcome || "",
      risks: row.risks || "",
      tags: row.tags || [],
      status: row.status,
      visibility: row.visibility || "cross-tenant",
      version: row.version || 1,
      supersededBy: row.superseded_by || null,
      createdAt: new Date(row.created_at),
    };
  }

  function rowToApproved(row: LessonApprovedRow): LessonApproved {
    return {
      ...rowToCandidate(row),
      status: "approved",
      approvedBy: row.approved_by,
      approvedAt: new Date(row.approved_at),
      editedContent: row.edited_content || "",
      embedding: row.embedding ? JSON.parse(row.embedding) : null,
    };
  }

  const store: PgVectorLessonStore = {
    async insertCandidate(data) {
      const id = crypto.randomUUID();
      const res = await pool.query<LessonCandidateRow>(
        `
        INSERT INTO lesson_candidate (id, conversation_id, location_id, title, problem, context, steps_applied, skills_used, outcome, risks, tags, status, visibility, version, superseded_by, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW())
        RETURNING *
      `,
        [
          id, data.conversationId, data.locationId, data.title, data.problem, data.context,
          JSON.stringify(data.stepsApplied), JSON.stringify(data.skillsUsed),
          data.outcome, data.risks, JSON.stringify(data.tags),
          data.status, data.visibility, data.version, data.supersededBy,
        ],
      );
      return rowToCandidate(res.rows[0]);
    },

    async getCandidate(id) {
      const res = await pool.query<LessonCandidateRow>(
        "SELECT * FROM lesson_candidate WHERE id = $1",
        [id],
      );
      return res.rows[0] ? rowToCandidate(res.rows[0]) : null;
    },

    async listPending(filters) {
      let sql = "SELECT * FROM lesson_candidate WHERE status = 'pending'";
      const params: unknown[] = [];
      if (filters?.locationId) {
        params.push(filters.locationId);
        sql += ` AND location_id = $${params.length}`;
      }
      sql += " ORDER BY created_at DESC";
      const res = await pool.query<LessonCandidateRow>(sql, params);
      return res.rows.map(rowToCandidate);
    },

    async approve(id, approvedBy, editedContent, visibility) {
      const candidate = await store.getCandidate(id);
      if (!candidate) throw new Error(`Lesson ${id} not found`);

      const approvedId = crypto.randomUUID();

      // Generar embedding semántico del contenido editado + problema
      const textToEmbed = `${candidate.title}\n${candidate.problem}\n${editedContent}`;
      const embedding = await embeddingProvider.embed(textToEmbed);

      await pool.query("BEGIN");
      try {
        const res = await pool.query<LessonApprovedRow>(
          `
          INSERT INTO lesson_approved (id, conversation_id, location_id, title, problem, context, steps_applied, skills_used, outcome, risks, tags, visibility, version, superseded_by, approved_by, approved_at, edited_content, created_at, embedding)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW(), $16, NOW(), $17)
          RETURNING *
        `,
          [
            approvedId, candidate.conversationId, candidate.locationId,
            candidate.title, candidate.problem, candidate.context,
            JSON.stringify(candidate.stepsApplied), JSON.stringify(candidate.skillsUsed),
            candidate.outcome, candidate.risks, JSON.stringify(candidate.tags),
            visibility, candidate.version, candidate.supersededBy,
            approvedBy, editedContent, `[${embedding.join(",")}]`,
          ],
        );

        await pool.query("UPDATE lesson_candidate SET status = 'approved' WHERE id = $1", [id]);
        await pool.query("COMMIT");

        return rowToApproved(res.rows[0]);
      } catch (err) {
        await pool.query("ROLLBACK");
        throw err;
      }
    },

    async reject(id) {
      await pool.query("UPDATE lesson_candidate SET status = 'rejected' WHERE id = $1", [id]);
    },

    async close() {
      await pool.end();
    },

    async search(query, ctx, topK = 3) {
      const queryEmbedding = await embeddingProvider.embed(query);

      let sql = `
        SELECT la.*, (la.embedding <=> $1) as distance
        FROM lesson_approved la
        WHERE 1=1
      `;
      const params: unknown[] = [`[${queryEmbedding.join(",")}]`];

      if (ctx.role === "client") {
        params.push(ctx.locationId);
        sql += ` AND (la.visibility = 'cross-tenant' OR la.location_id = $${params.length})`;
      }

      sql += ` ORDER BY distance ASC LIMIT $${params.length + 1}`;
      params.push(topK);

      const res = await pool.query<LessonApprovedRow>(sql, params);
      return res.rows.map((row) => ({
        lesson: rowToApproved(row),
        score: 1 - (row.distance ?? 0),
      }));
    },

    async getApproved(id) {
      const res = await pool.query<LessonApprovedRow>(
        "SELECT * FROM lesson_approved WHERE id = $1",
        [id],
      );
      return res.rows[0] ? rowToApproved(res.rows[0]) : null;
    },
  };

  return store;
}

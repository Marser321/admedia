import { sqliteTable, text, integer, primaryKey, blob, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { AdapterAccountType } from "next-auth/adapters";

// --- Auth.js Tables (NextAuth v5 compatibility) ---

export const users = sqliteTable("user", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: integer("emailVerified", { mode: "timestamp_ms" }),
  image: text("image"),
  role: text("role").$type<"internal" | "client">().default("client").notNull(),
  locationId: text("location_id"), // Para clientes
  hashedPassword: text("hashed_password"), // Para login interno
  ghlAccessToken: text("ghl_access_token"),
  ghlRefreshToken: text("ghl_refresh_token"),
  ghlExpiresAt: integer("ghl_expires_at", { mode: "timestamp_ms" }),
  ghlScopes: text("ghl_scopes"),
});

export const accounts = sqliteTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => ({
    compoundKey: primaryKey({
      columns: [account.provider, account.providerAccountId],
    }),
  })
);

export const sessions = sqliteTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: integer("expires", { mode: "timestamp_ms" }).notNull(),
});

// --- App Logic Tables ---

export const conversations = sqliteTable("conversation", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  locationId: text("location_id").notNull(),
  title: text("title").default("Nueva Conversación"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  lastMessageAt: integer("last_message_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  
  // Phase 19: Uroboros V2 (Auto-Lesson Loop)
  closedAt: integer("closed_at", { mode: "timestamp_ms" }),
  closeReason: text("close_reason").$type<"explicit" | "inactivity" | "semantic" | "manual_admin">(),
  lessonExtractedAt: integer("lesson_extracted_at", { mode: "timestamp_ms" }),
});

export const messages = sqliteTable("message", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  conversationId: text("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").$type<"user" | "assistant" | "system" | "tool">().notNull(),
  content: text("content").notNull(),
  toolCalls: text("tool_calls"), // JSON stringificado si role == tool
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});

// --- Phase 3: Learning Loop (Cerebro V2) ---

export const lessons = sqliteTable("lesson", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text("title").notNull(),
  problem: text("problem").notNull(),
  context: text("context").default(""),
  stepsApplied: text("steps_applied").notNull().default("[]"),     // JSON array
  skillsUsed: text("skills_used").notNull().default("[]"),         // JSON array
  outcome: text("outcome").default(""),
  risks: text("risks").notNull().default("[]"),                    // JSON array
  tags: text("tags").notNull().default("[]"),                      // JSON array
  visibility: text("visibility").$type<"private" | "cross-tenant">().default("private"),
  confidence: integer("confidence").default(50),
  status: text("status").$type<"pending" | "approved" | "rejected">().default("pending"),
  
  // Relations
  locationId: text("location_id"),
  sourceConversationId: text("source_conversation_id").references(() => conversations.id),
  approvedBy: text("approved_by").references(() => users.id),
  
  // Timestamps
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  approvedAt: integer("approved_at", { mode: "timestamp_ms" }),
});

// --- Phase 3: Action Logs (Transparency Engine) ---

export const actionLogs = sqliteTable("action_log", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  conversationId: text("conversation_id").references(() => conversations.id),
  locationId: text("location_id").notNull(),
  type: text("type").$type<"API_CALL" | "TOOL_EXEC" | "LLM_THOUGHT" | "SYSTEM">().notNull(),
  status: text("status").$type<"success" | "error" | "pending">().default("pending"),
  method: text("method"),                   // GET, POST, etc.
  endpoint: text("endpoint"),               // /ghl/pipelines, etc.
  params: text("params"),                   // JSON stringified
  result: text("result"),                   // JSON stringified
  duration: integer("duration"),            // milliseconds
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});

// --- Phase 12: Custom Snapshots (Snapshot Evolution) ---
// Versiones personalizadas de snapshots base, persistidas por locationId.
// Permite a usuarios guardar variaciones de un snapshot YAML del catálogo
// con sus propios custom_fields, tags, pipelines, workflows extra.

export const customSnapshots = sqliteTable("custom_snapshot", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),

  // Referencia al snapshot base del catálogo YAML (ej: "migratorio")
  baseSnapshotId: text("base_snapshot_id").notNull(),
  // Versión del base al momento de customizar (para detectar drift si cambia el YAML)
  baseVersion: integer("base_version").notNull(),

  // Metadata de la versión custom
  name: text("name").notNull(),                    // ej: "Migratorio - Estudio Pérez"
  description: text("description").default(""),

  // Snapshot completo serializado (JSON) — pasa por snapshotCatalogSchema validation
  schemaJson: text("schema_json").notNull(),

  // Multi-tenant scope (D-08)
  locationId: text("location_id").notNull(),
  createdBy: text("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),

  // Timestamps
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});

// --- Phase 10: RAG Pipeline ---

export const knowledgeFragments = sqliteTable("knowledge_fragment", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  lessonId: text("lesson_id").notNull().references(() => lessons.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  embedding: blob("embedding", { mode: "buffer" }), // Almacena el vector. SQLite vss o pgvector blob
  chunkIndex: integer("chunk_index").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});

// --- Phase 18: Snapshot Master (Evolution Tracking) ---

export const snapshotDeployments = sqliteTable("snapshot_deployment", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  locationId: text("location_id").notNull(),
  snapshotId: text("snapshot_id").notNull(),      // ej: "migratorio" o "custom:<uuid>"
  version: integer("version").notNull(),
  status: text("status").$type<"success" | "failed" | "partial">().notNull(),
  deployedAt: integer("deployed_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  deployedBy: text("deployed_by").references(() => users.id),
  manifest: text("manifest"),                     // JSON stringified con los IDs de recursos creados en GHL
});

// --- Phase 26: Webhooks Inbound (Reliability & Dispatcher) ---

export const webhookEvents = sqliteTable("webhook_event", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").notNull(),  // "ContactCreate", "OpportunityStatusUpdate", etc
  locationId: text("location_id").notNull(),
  payload: text("payload").notNull(),  // JSON crudo
  signature: text("signature"),
  status: text("status").$type<"pending" | "processed" | "failed" | "ignored">().default("pending"),
  attempts: integer("attempts").default(0),
  lastError: text("last_error"),
  receivedAt: integer("received_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
  processedAt: integer("processed_at", { mode: "timestamp_ms" }),
});

// --- Phase 19: Uroboros V2 Metrics ---

export const autoLessonMetrics = sqliteTable("auto_lesson_metric", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  conversationId: text("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  closeReason: text("close_reason")
    .$type<"explicit" | "inactivity" | "semantic" | "manual_admin">()
    .notNull(),
  inactivitySec: integer("inactivity_sec"),
  semanticSignals: text("semantic_signals"), // JSON array stringificado
  extractedAt: integer("extracted_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  curatorAction: text("curator_action").$type<"approved" | "rejected" | "wrong_trigger" | "edited" | null>(),
  curatedAt: integer("curated_at", { mode: "timestamp_ms" }),
});
// --- Phase 20: Uroboros V2 Skill Gap Detection ---

export const skillSuggestions = sqliteTable("skill_suggestion", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  description: text("description").notNull(),
  suggestedName: text("suggested_name").notNull().unique(),
  ghlEndpointGuess: text("ghl_endpoint_guess"),
  exampleInput: text("example_input"), // JSON stringified
  userRequestExcerpt: text("user_request_excerpt").notNull(),
  source: text("source").$type<"agent_self_reported" | "error_pattern" | "no_tool_call_pattern">().notNull(),
  occurrences: integer("occurrences").default(1),
  status: text("status").$type<"pending" | "approved" | "rejected" | "implemented">().default("pending"),
  rejectReason: text("reject_reason"),
  generatedStubPath: text("generated_stub_path"),
  locationId: text("location_id"),
  userId: text("user_id").references(() => users.id),
  reviewedBy: text("reviewed_by").references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
});
// --- Phase 21: Uroboros V2 Continuous Learning Pipeline ---

export const promptVersions = sqliteTable("prompt_version", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  fileName: text("file_name").$type<"SOUL.md" | "GLOBAL_RULES.md" | "KNOWLEDGE.md">().notNull(),
  version: integer("version").notNull(),
  content: text("content").notNull(),
  contentHash: text("content_hash").notNull(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  isCurrent: integer("is_current", { mode: "boolean" }).default(false),
  changelog: text("changelog"),
});

export const learningProposals = sqliteTable("learning_proposal", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").$type<"prompt_edit" | "skill_description" | "global_rule" | "knowledge_addition">().notNull(),
  targetFile: text("target_file"),
  diff: text("diff").notNull(),
  rationale: text("rationale").notNull(),
  evidenceJson: text("evidence_json").notNull(),
  generatedAt: integer("generated_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  status: text("status").$type<"pending" | "approved" | "rejected" | "edited_and_applied">().default("pending"),
  rejectReason: text("reject_reason"),
  reviewedBy: text("reviewed_by").references(() => users.id),
  reviewedAt: integer("reviewed_at", { mode: "timestamp_ms" }),
  appliedVersionId: text("applied_version_id"),
});

export const skillUsageMetrics = sqliteTable("skill_usage_metric", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  skillName: text("skill_name").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD
  invocations: integer("invocations").default(0),
  successCount: integer("success_count").default(0),
  errorCount: integer("error_count").default(0),
  totalDurationMs: integer("total_duration_ms").default(0),
  reformulationsAfter: integer("reformulations_after").default(0),
}, (table) => ({
  skillDateIdx: uniqueIndex("skill_date_idx").on(table.skillName, table.date),
}));
export const securityEvents = sqliteTable("security_event", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").$type<
    "login_success" | "login_fail" | "logout" |
    "token_refresh" | "token_revoked" |
    "scope_denied" | "cross_tenant_attempt" |
    "password_change" | "oauth_grant"
  >().notNull(),
  userId: text("user_id").references(() => users.id),
  locationId: text("location_id"),
  ip: text("ip"),
  userAgent: text("user_agent"),
  metadata: text("metadata"), // JSON
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});

export const requestMetrics = sqliteTable("request_metric", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  reqId: text("req_id").notNull(),
  endpoint: text("endpoint").notNull(),
  method: text("method").notNull(),
  status: integer("status").notNull(),
  durationMs: integer("duration_ms").notNull(),
  userId: text("user_id"),
  locationId: text("location_id"),
  errorMessage: text("error_message"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
});

// --- Phase 25: Snapshot Preparations (Persistence) ---

export const snapshotDrafts = sqliteTable("snapshot_draft", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  locationId: text("location_id").notNull(),
  baseSnapshotId: text("base_snapshot_id").notNull(),
  overrideJson: text("override_json").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
}, (table) => ({
  locSnapshotIdx: uniqueIndex("loc_snapshot_idx").on(table.locationId, table.baseSnapshotId),
}));

// --- Phase 33 T-33.1B: Saved Locations (multi-cliente switch rápido) ---

export const savedLocations = sqliteTable("saved_location", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  locationId: text("location_id").notNull(),
  label: text("label").notNull(), // ej: "Cliente migratorio - Caracas"
  ghlAccessToken: text("ghl_access_token"), // encriptado AES-256-GCM, opcional
  isActive: integer("is_active", { mode: "boolean" }).default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
  lastUsedAt: integer("last_used_at", { mode: "timestamp_ms" }).$defaultFn(() => new Date()),
}, (table) => ({
  userLocIdx: uniqueIndex("saved_loc_user_loc_idx").on(table.userId, table.locationId),
}));
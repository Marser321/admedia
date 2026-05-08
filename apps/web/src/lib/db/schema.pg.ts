import { pgTable, text, integer, primaryKey, timestamp, boolean, uniqueIndex, jsonb } from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";

// --- Auth.js Tables (NextAuth v5 compatibility) ---

export const users = pgTable("user", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  role: text("role").$type<"internal" | "client">().default("client").notNull(),
  locationId: text("location_id"),
  hashedPassword: text("hashed_password"),
  ghlAccessToken: text("ghl_access_token"),
  ghlRefreshToken: text("ghl_refresh_token"),
  ghlExpiresAt: timestamp("ghl_expires_at", { mode: "date" }),
  ghlScopes: text("ghl_scopes"),
});

export const accounts = pgTable(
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

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

// --- App Logic Tables ---

export const conversations = pgTable("conversation", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  locationId: text("location_id").notNull(),
  title: text("title").default("Nueva Conversación"),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
  lastMessageAt: timestamp("last_message_at", { mode: "date" }).$defaultFn(() => new Date()),
  closedAt: timestamp("closed_at", { mode: "date" }),
  closeReason: text("close_reason").$type<"explicit" | "inactivity" | "semantic" | "manual_admin">(),
  lessonExtractedAt: timestamp("lesson_extracted_at", { mode: "date" }),
});

export const messages = pgTable("message", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  conversationId: text("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").$type<"user" | "assistant" | "system" | "tool">().notNull(),
  content: text("content").notNull(),
  toolCalls: text("tool_calls"),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
});

export const lessons = pgTable("lesson", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text("title").notNull(),
  problem: text("problem").notNull(),
  context: text("context").default(""),
  stepsApplied: text("steps_applied").notNull().default("[]"),
  skillsUsed: text("skills_used").notNull().default("[]"),
  outcome: text("outcome").default(""),
  risks: text("risks").notNull().default("[]"),
  tags: text("tags").notNull().default("[]"),
  visibility: text("visibility").$type<"private" | "cross-tenant">().default("private"),
  confidence: integer("confidence").default(50),
  status: text("status").$type<"pending" | "approved" | "rejected">().default("pending"),
  locationId: text("location_id"),
  sourceConversationId: text("source_conversation_id").references(() => conversations.id),
  approvedBy: text("approved_by").references(() => users.id),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
  approvedAt: timestamp("approved_at", { mode: "date" }),
});

export const actionLogs = pgTable("action_log", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  conversationId: text("conversation_id").references(() => conversations.id),
  locationId: text("location_id").notNull(),
  type: text("type").$type<"API_CALL" | "TOOL_EXEC" | "LLM_THOUGHT" | "SYSTEM">().notNull(),
  status: text("status").$type<"success" | "error" | "pending">().default("pending"),
  method: text("method"),
  endpoint: text("endpoint"),
  params: text("params"),
  result: text("result"),
  duration: integer("duration"),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
});

export const customSnapshots = pgTable("custom_snapshot", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  baseSnapshotId: text("base_snapshot_id").notNull(),
  baseVersion: integer("base_version").notNull(),
  name: text("name").notNull(),
  description: text("description").default(""),
  schemaJson: text("schema_json").notNull(),
  locationId: text("location_id").notNull(),
  createdBy: text("created_by")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at", { mode: "date" }).$defaultFn(() => new Date()),
});

export const knowledgeFragments = pgTable("knowledge_fragment", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  lessonId: text("lesson_id").notNull().references(() => lessons.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  embedding: jsonb("embedding"), // En PG usaremos JSONB o vector si instalamos pgvector
  chunkIndex: integer("chunk_index").notNull(),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
});

export const snapshotDeployments = pgTable("snapshot_deployment", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  locationId: text("location_id").notNull(),
  snapshotId: text("snapshot_id").notNull(),
  version: integer("version").notNull(),
  status: text("status").$type<"success" | "failed" | "partial">().notNull(),
  deployedAt: timestamp("deployed_at", { mode: "date" }).$defaultFn(() => new Date()),
  deployedBy: text("deployed_by").references(() => users.id),
  manifest: text("manifest"),
});

export const webhookEvents = pgTable("webhook_event", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").notNull(),
  locationId: text("location_id").notNull(),
  payload: text("payload").notNull(),
  signature: text("signature"),
  status: text("status").$type<"pending" | "processed" | "failed" | "ignored">().default("pending"),
  attempts: integer("attempts").default(0),
  lastError: text("last_error"),
  receivedAt: timestamp("received_at", { mode: "date" }).notNull().$defaultFn(() => new Date()),
  processedAt: timestamp("processed_at", { mode: "date" }),
});

export const autoLessonMetrics = pgTable("auto_lesson_metric", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  conversationId: text("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  closeReason: text("close_reason")
    .$type<"explicit" | "inactivity" | "semantic" | "manual_admin">()
    .notNull(),
  inactivitySec: integer("inactivity_sec"),
  semanticSignals: text("semantic_signals"),
  extractedAt: timestamp("extracted_at", { mode: "date" }).$defaultFn(() => new Date()),
  curatorAction: text("curator_action").$type<"approved" | "rejected" | "wrong_trigger" | "edited" | null>(),
  curatedAt: timestamp("curated_at", { mode: "date" }),
});

export const skillSuggestions = pgTable("skill_suggestion", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  description: text("description").notNull(),
  suggestedName: text("suggested_name").notNull().unique(),
  ghlEndpointGuess: text("ghl_endpoint_guess"),
  exampleInput: text("example_input"),
  userRequestExcerpt: text("user_request_excerpt").notNull(),
  source: text("source").$type<"agent_self_reported" | "error_pattern" | "no_tool_call_pattern">().notNull(),
  occurrences: integer("occurrences").default(1),
  status: text("status").$type<"pending" | "approved" | "rejected" | "implemented">().default("pending"),
  rejectReason: text("reject_reason"),
  generatedStubPath: text("generated_stub_path"),
  locationId: text("location_id"),
  userId: text("user_id").references(() => users.id),
  reviewedBy: text("reviewed_by").references(() => users.id),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
  reviewedAt: timestamp("reviewed_at", { mode: "date" }),
});

export const promptVersions = pgTable("prompt_version", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  fileName: text("file_name").$type<"SOUL.md" | "GLOBAL_RULES.md" | "KNOWLEDGE.md">().notNull(),
  version: integer("version").notNull(),
  content: text("content").notNull(),
  contentHash: text("content_hash").notNull(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
  isCurrent: boolean("is_current").default(false),
  changelog: text("changelog"),
});

export const learningProposals = pgTable("learning_proposal", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  type: text("type").$type<"prompt_edit" | "skill_description" | "global_rule" | "knowledge_addition">().notNull(),
  targetFile: text("target_file"),
  diff: text("diff").notNull(),
  rationale: text("rationale").notNull(),
  evidenceJson: text("evidence_json").notNull(),
  generatedAt: timestamp("generated_at", { mode: "date" }).$defaultFn(() => new Date()),
  status: text("status").$type<"pending" | "approved" | "rejected" | "edited_and_applied">().default("pending"),
  rejectReason: text("reject_reason"),
  reviewedBy: text("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { mode: "date" }),
  appliedVersionId: text("applied_version_id"),
});

export const skillUsageMetrics = pgTable("skill_usage_metric", {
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

export const securityEvents = pgTable("security_event", {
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
  metadata: text("metadata"),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
});

export const requestMetrics = pgTable("request_metric", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  reqId: text("req_id").notNull(),
  endpoint: text("endpoint").notNull(),
  method: text("method").notNull(),
  status: integer("status").notNull(),
  durationMs: integer("duration_ms").notNull(),
  userId: text("user_id"),
  locationId: text("location_id"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
});

export const snapshotDrafts = pgTable("snapshot_draft", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  locationId: text("location_id").notNull(),
  baseSnapshotId: text("base_snapshot_id").notNull(),
  overrideJson: text("override_json").notNull(),
  updatedAt: timestamp("updated_at", { mode: "date" }).$defaultFn(() => new Date()),
}, (table) => ({
  locSnapshotIdx: uniqueIndex("loc_snapshot_idx").on(table.locationId, table.baseSnapshotId),
}));

// --- Phase 33 T-33.1B: Saved Locations (multi-cliente switch rápido) ---

export const savedLocations = pgTable("saved_location", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  locationId: text("location_id").notNull(),
  label: text("label").notNull(),
  ghlAccessToken: text("ghl_access_token"),
  isActive: boolean("is_active").default(false),
  createdAt: timestamp("created_at", { mode: "date" }).$defaultFn(() => new Date()),
  lastUsedAt: timestamp("last_used_at", { mode: "date" }).$defaultFn(() => new Date()),
}, (table) => ({
  userLocIdx: uniqueIndex("saved_loc_user_loc_idx").on(table.userId, table.locationId),
}));

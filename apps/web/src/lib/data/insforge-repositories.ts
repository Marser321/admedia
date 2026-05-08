import { createInsForgeClient, type InsForgeAppClient } from "@/lib/insforge/client";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type ProfileRole = "internal" | "client";
export type MessageRole = "user" | "assistant" | "system" | "tool";

export type ProfileRecord = {
  id?: string;
  user_id?: string | null;
  email?: string | null;
  name?: string | null;
  role?: ProfileRole;
  location_id?: string | null;
  ghl_access_token_encrypted?: string | null;
  ghl_refresh_token_encrypted?: string | null;
  ghl_expires_at?: string | null;
  ghl_scopes?: string | null;
  metadata?: JsonValue;
};

export type ConversationRecord = {
  id?: string;
  user_id: string;
  location_id: string;
  title?: string | null;
  closed_at?: string | null;
  close_reason?: string | null;
  lesson_extracted_at?: string | null;
};

export type MessageRecord = {
  id?: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  tool_calls?: JsonValue;
};

export type LessonRecord = {
  id?: string;
  title: string;
  problem: string;
  context?: string;
  steps_applied?: JsonValue;
  skills_used?: JsonValue;
  outcome?: string;
  risks?: JsonValue;
  tags?: JsonValue;
  visibility?: "private" | "cross-tenant";
  confidence?: number;
  status?: "pending" | "approved" | "rejected";
  location_id?: string | null;
  source_conversation_id?: string | null;
  approved_by?: string | null;
  approved_at?: string | null;
};

type ClientLike = InsForgeAppClient;

function client(accessToken?: string | null): ClientLike {
  return createInsForgeClient(accessToken);
}

function raise(error: unknown): never {
  if (error instanceof Error) throw error;
  throw new Error(String(error));
}

function single<T>(data: T[] | T | null, error: unknown): T | null {
  if (error) raise(error);
  if (Array.isArray(data)) return data[0] ?? null;
  return data;
}

function many<T>(data: T[] | null, error: unknown): T[] {
  if (error) raise(error);
  return data ?? [];
}

export const profilesRepository = {
  async getByUserId(userId: string, accessToken?: string | null): Promise<ProfileRecord | null> {
    const { data, error } = await client(accessToken).database
      .from("profiles")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    return single<ProfileRecord>(data, error);
  },

  async getByEmail(email: string, accessToken?: string | null): Promise<ProfileRecord | null> {
    const { data, error } = await client(accessToken).database
      .from("profiles")
      .select("*")
      .eq("email", email)
      .maybeSingle();
    return single<ProfileRecord>(data, error);
  },

  async upsert(profile: ProfileRecord, accessToken?: string | null): Promise<ProfileRecord> {
    const { data, error } = await client(accessToken).database
      .from("profiles")
      .upsert(profile, { onConflict: "user_id" })
      .select()
      .single();
    const record = single<ProfileRecord>(data, error);
    if (!record) throw new Error("InsForge profile upsert returned no data.");
    return record;
  },
};

export const conversationsRepository = {
  async listForLocation(locationId: string, accessToken?: string | null): Promise<ConversationRecord[]> {
    const { data, error } = await client(accessToken).database
      .from("conversations")
      .select("*")
      .eq("location_id", locationId)
      .order("last_message_at", { ascending: false });
    return many<ConversationRecord>(data, error);
  },

  async listAll(accessToken?: string | null): Promise<ConversationRecord[]> {
    const { data, error } = await client(accessToken).database
      .from("conversations")
      .select("*")
      .order("last_message_at", { ascending: false });
    return many<ConversationRecord>(data, error);
  },

  async getById(id: string, accessToken?: string | null): Promise<ConversationRecord | null> {
    const { data, error } = await client(accessToken).database
      .from("conversations")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    return single<ConversationRecord>(data, error);
  },

  async create(input: ConversationRecord, accessToken?: string | null): Promise<ConversationRecord> {
    const { data, error } = await client(accessToken).database
      .from("conversations")
      .insert(input)
      .select()
      .single();
    const record = single<ConversationRecord>(data, error);
    if (!record) throw new Error("InsForge conversation insert returned no data.");
    return record;
  },
};

export const messagesRepository = {
  async listForConversation(conversationId: string, accessToken?: string | null): Promise<MessageRecord[]> {
    const { data, error } = await client(accessToken).database
      .from("messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    return many<MessageRecord>(data, error);
  },

  async create(input: MessageRecord, accessToken?: string | null): Promise<MessageRecord> {
    const { data, error } = await client(accessToken).database
      .from("messages")
      .insert(input)
      .select()
      .single();
    const record = single<MessageRecord>(data, error);
    if (!record) throw new Error("InsForge message insert returned no data.");
    return record;
  },
};

export const lessonsRepository = {
  async list(locationId?: string | null, accessToken?: string | null): Promise<LessonRecord[]> {
    let query = client(accessToken).database.from("lessons").select("*").order("created_at", { ascending: false });
    if (locationId) query = query.eq("location_id", locationId);
    const { data, error } = await query;
    return many<LessonRecord>(data, error);
  },

  async create(input: LessonRecord, accessToken?: string | null): Promise<LessonRecord> {
    const { data, error } = await client(accessToken).database.from("lessons").insert(input).select().single();
    const record = single<LessonRecord>(data, error);
    if (!record) throw new Error("InsForge lesson insert returned no data.");
    return record;
  },

  async updateStatus(
    id: string,
    status: "approved" | "rejected",
    reviewerId?: string | null,
    accessToken?: string | null,
  ): Promise<LessonRecord> {
    const { data, error } = await client(accessToken).database
      .from("lessons")
      .update({
        status,
        approved_by: status === "approved" ? reviewerId : null,
        approved_at: status === "approved" ? new Date().toISOString() : null,
      })
      .eq("id", id)
      .select()
      .single();
    const record = single<LessonRecord>(data, error);
    if (!record) throw new Error("InsForge lesson update returned no data.");
    return record;
  },
};

export const webhookEventsRepository = {
  async create(input: {
    id?: string;
    type: string;
    location_id: string;
    payload: JsonValue;
    signature?: string | null;
  }, accessToken?: string | null) {
    const { data, error } = await client(accessToken).database
      .from("webhook_events")
      .insert(input)
      .select()
      .single();
    return single(data, error);
  },

  async getById(id: string, accessToken?: string | null) {
    const { data, error } = await client(accessToken).database
      .from("webhook_events")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    return single<Record<string, JsonValue>>(data, error);
  },

  async listPending(limit = 50, accessToken?: string | null) {
    const { data, error } = await client(accessToken).database
      .from("webhook_events")
      .select("*")
      .eq("status", "pending")
      .order("received_at", { ascending: true })
      .limit(limit);
    return many(data, error);
  },

  async listFailedRetriable(limit = 10, accessToken?: string | null) {
    const { data, error } = await client(accessToken).database
      .from("webhook_events")
      .select("*")
      .eq("status", "failed")
      .lt("attempts", 3)
      .order("received_at", { ascending: true })
      .limit(limit);
    return many<Record<string, JsonValue>>(data, error);
  },

  async markIgnored(id: string, accessToken?: string | null) {
    const { error } = await client(accessToken).database
      .from("webhook_events")
      .update({ status: "ignored", processed_at: new Date().toISOString() })
      .eq("id", id);
    if (error) raise(error);
  },

  async markProcessed(id: string, attempts: number, accessToken?: string | null) {
    const { error } = await client(accessToken).database
      .from("webhook_events")
      .update({
        status: "processed",
        processed_at: new Date().toISOString(),
        attempts: attempts + 1,
      })
      .eq("id", id);
    if (error) raise(error);
  },

  async markFailed(id: string, attempts: number, lastError: string, accessToken?: string | null) {
    const { error } = await client(accessToken).database
      .from("webhook_events")
      .update({
        status: "failed",
        last_error: lastError,
        attempts: attempts + 1,
      })
      .eq("id", id);
    if (error) raise(error);
  },
};

export const metricsRepository = {
  async recordSecurityEvent(input: Record<string, JsonValue>, accessToken?: string | null) {
    const { error } = await client(accessToken).database.from("security_events").insert(input);
    if (error) raise(error);
  },

  async recordRequestMetric(input: Record<string, JsonValue>, accessToken?: string | null) {
    const { error } = await client(accessToken).database.from("request_metrics").insert(input);
    if (error) raise(error);
  },
};

CREATE TABLE "account" (
	"userId" text NOT NULL,
	"type" text NOT NULL,
	"provider" text NOT NULL,
	"providerAccountId" text NOT NULL,
	"refresh_token" text,
	"access_token" text,
	"expires_at" integer,
	"token_type" text,
	"scope" text,
	"id_token" text,
	"session_state" text,
	CONSTRAINT "account_provider_providerAccountId_pk" PRIMARY KEY("provider","providerAccountId")
);
--> statement-breakpoint
CREATE TABLE "action_log" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text,
	"location_id" text NOT NULL,
	"type" text NOT NULL,
	"status" text DEFAULT 'pending',
	"method" text,
	"endpoint" text,
	"params" text,
	"result" text,
	"duration" integer,
	"created_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "auto_lesson_metric" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text NOT NULL,
	"close_reason" text NOT NULL,
	"inactivity_sec" integer,
	"semantic_signals" text,
	"extracted_at" timestamp,
	"curator_action" text,
	"curated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "conversation" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"location_id" text NOT NULL,
	"title" text DEFAULT 'Nueva Conversación',
	"created_at" timestamp,
	"last_message_at" timestamp,
	"closed_at" timestamp,
	"close_reason" text,
	"lesson_extracted_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "custom_snapshot" (
	"id" text PRIMARY KEY NOT NULL,
	"base_snapshot_id" text NOT NULL,
	"base_version" integer NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '',
	"schema_json" text NOT NULL,
	"location_id" text NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "knowledge_fragment" (
	"id" text PRIMARY KEY NOT NULL,
	"lesson_id" text NOT NULL,
	"content" text NOT NULL,
	"embedding" jsonb,
	"chunk_index" integer NOT NULL,
	"created_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "learning_proposal" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"target_file" text,
	"diff" text NOT NULL,
	"rationale" text NOT NULL,
	"evidence_json" text NOT NULL,
	"generated_at" timestamp,
	"status" text DEFAULT 'pending',
	"reject_reason" text,
	"reviewed_by" text,
	"reviewed_at" timestamp,
	"applied_version_id" text
);
--> statement-breakpoint
CREATE TABLE "lesson" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"problem" text NOT NULL,
	"context" text DEFAULT '',
	"steps_applied" text DEFAULT '[]' NOT NULL,
	"skills_used" text DEFAULT '[]' NOT NULL,
	"outcome" text DEFAULT '',
	"risks" text DEFAULT '[]' NOT NULL,
	"tags" text DEFAULT '[]' NOT NULL,
	"visibility" text DEFAULT 'private',
	"confidence" integer DEFAULT 50,
	"status" text DEFAULT 'pending',
	"location_id" text,
	"source_conversation_id" text,
	"approved_by" text,
	"created_at" timestamp,
	"approved_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "message" (
	"id" text PRIMARY KEY NOT NULL,
	"conversation_id" text NOT NULL,
	"role" text NOT NULL,
	"content" text NOT NULL,
	"tool_calls" text,
	"created_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "prompt_version" (
	"id" text PRIMARY KEY NOT NULL,
	"file_name" text NOT NULL,
	"version" integer NOT NULL,
	"content" text NOT NULL,
	"content_hash" text NOT NULL,
	"created_by" text,
	"created_at" timestamp,
	"is_current" boolean DEFAULT false,
	"changelog" text
);
--> statement-breakpoint
CREATE TABLE "request_metric" (
	"id" text PRIMARY KEY NOT NULL,
	"req_id" text NOT NULL,
	"endpoint" text NOT NULL,
	"method" text NOT NULL,
	"status" integer NOT NULL,
	"duration_ms" integer NOT NULL,
	"user_id" text,
	"location_id" text,
	"error_message" text,
	"created_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "security_event" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"user_id" text,
	"location_id" text,
	"ip" text,
	"user_agent" text,
	"metadata" text,
	"created_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "session" (
	"sessionToken" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"expires" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skill_suggestion" (
	"id" text PRIMARY KEY NOT NULL,
	"description" text NOT NULL,
	"suggested_name" text NOT NULL,
	"ghl_endpoint_guess" text,
	"example_input" text,
	"user_request_excerpt" text NOT NULL,
	"source" text NOT NULL,
	"occurrences" integer DEFAULT 1,
	"status" text DEFAULT 'pending',
	"reject_reason" text,
	"generated_stub_path" text,
	"location_id" text,
	"user_id" text,
	"reviewed_by" text,
	"created_at" timestamp,
	"reviewed_at" timestamp,
	CONSTRAINT "skill_suggestion_suggested_name_unique" UNIQUE("suggested_name")
);
--> statement-breakpoint
CREATE TABLE "skill_usage_metric" (
	"id" text PRIMARY KEY NOT NULL,
	"skill_name" text NOT NULL,
	"date" text NOT NULL,
	"invocations" integer DEFAULT 0,
	"success_count" integer DEFAULT 0,
	"error_count" integer DEFAULT 0,
	"total_duration_ms" integer DEFAULT 0,
	"reformulations_after" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "snapshot_deployment" (
	"id" text PRIMARY KEY NOT NULL,
	"location_id" text NOT NULL,
	"snapshot_id" text NOT NULL,
	"version" integer NOT NULL,
	"status" text NOT NULL,
	"deployed_at" timestamp,
	"deployed_by" text,
	"manifest" text
);
--> statement-breakpoint
CREATE TABLE "snapshot_draft" (
	"id" text PRIMARY KEY NOT NULL,
	"location_id" text NOT NULL,
	"base_snapshot_id" text NOT NULL,
	"override_json" text NOT NULL,
	"updated_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"email" text NOT NULL,
	"emailVerified" timestamp,
	"image" text,
	"role" text DEFAULT 'client' NOT NULL,
	"location_id" text,
	"hashed_password" text,
	"ghl_access_token" text,
	"ghl_refresh_token" text,
	"ghl_expires_at" timestamp,
	"ghl_scopes" text,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "webhook_event" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"location_id" text NOT NULL,
	"payload" text NOT NULL,
	"signature" text,
	"status" text DEFAULT 'pending',
	"attempts" integer DEFAULT 0,
	"last_error" text,
	"received_at" timestamp NOT NULL,
	"processed_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_log" ADD CONSTRAINT "action_log_conversation_id_conversation_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auto_lesson_metric" ADD CONSTRAINT "auto_lesson_metric_conversation_id_conversation_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_snapshot" ADD CONSTRAINT "custom_snapshot_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "knowledge_fragment" ADD CONSTRAINT "knowledge_fragment_lesson_id_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lesson"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_proposal" ADD CONSTRAINT "learning_proposal_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson" ADD CONSTRAINT "lesson_source_conversation_id_conversation_id_fk" FOREIGN KEY ("source_conversation_id") REFERENCES "public"."conversation"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson" ADD CONSTRAINT "lesson_approved_by_user_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message" ADD CONSTRAINT "message_conversation_id_conversation_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prompt_version" ADD CONSTRAINT "prompt_version_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "security_event" ADD CONSTRAINT "security_event_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_suggestion" ADD CONSTRAINT "skill_suggestion_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skill_suggestion" ADD CONSTRAINT "skill_suggestion_reviewed_by_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snapshot_deployment" ADD CONSTRAINT "snapshot_deployment_deployed_by_user_id_fk" FOREIGN KEY ("deployed_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "skill_date_idx" ON "skill_usage_metric" USING btree ("skill_name","date");--> statement-breakpoint
CREATE UNIQUE INDEX "loc_snapshot_idx" ON "snapshot_draft" USING btree ("location_id","base_snapshot_id");
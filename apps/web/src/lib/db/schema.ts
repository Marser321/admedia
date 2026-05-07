import * as sqlite from "./schema.sqlite";
import * as pg from "./schema.pg";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
const isPg = url.startsWith("postgres://") || url.startsWith("postgresql://");

export const {
  users, accounts, sessions, conversations, messages, 
  lessons, actionLogs, customSnapshots, knowledgeFragments,
  snapshotDeployments, webhookEvents, autoLessonMetrics,
  skillSuggestions, promptVersions, learningProposals,
  skillUsageMetrics, securityEvents, requestMetrics, snapshotDrafts
} = (isPg ? pg : sqlite) as typeof sqlite;

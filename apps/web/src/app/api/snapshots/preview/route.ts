import { z } from "zod";
import { loadSnapshotFromCatalog } from "@inteligencia/core/skills/snapshots/deploy.js";
import { resolve } from "node:path";
import { NextResponse } from "next/server";
import { getAuthedSession, AuthError } from "@/lib/auth-guard";
import { parseJsonBody, handleApiError } from "@/lib/validate-request";

const previewBodySchema = z.object({
  snapshotId: z.string().min(1, "snapshotId requerido"),
});

function getCatalogDir() {
  return resolve(process.cwd(), "../../packages/core/src/skills/snapshots/catalog");
}

export async function POST(req: Request) {
  try {
    const session = await getAuthedSession();
    if (session.role !== "internal") {
      throw new AuthError("Solo usuarios internos pueden previsualizar snapshots", 403);
    }

    const { snapshotId } = await parseJsonBody(req, previewBodySchema);

    const catalogDir = getCatalogDir();
    const loaded = loadSnapshotFromCatalog(catalogDir, snapshotId);
    if (!loaded.ok) {
      return NextResponse.json({ error: loaded.error }, { status: 404 });
    }

    const snap = loaded.data;
    const lines = [
      `📦 Deploy Snapshot: ${snap.name} (v${snap.version})`,
      ``,
      snap.description,
      ``,
      `Recursos a crear:`,
    ];

    if (snap.custom_fields?.length) {
      lines.push(``, `🔧 Custom Fields (${snap.custom_fields.length}):`);
      for (const cf of snap.custom_fields) {
        lines.push(`   • ${cf.name} (${cf.type})${cf.values?.length ? `: [${cf.values.join(", ")}]` : ""}`);
      }
    }

    if (snap.tags?.length) {
      lines.push(``, `🏷️ Tags (${snap.tags.length}):`);
      for (const t of snap.tags) lines.push(`   • ${t.name}`);
    }

    if (snap.pipelines?.length) {
      lines.push(``, `📊 Pipelines (${snap.pipelines.length}):`);
      for (const p of snap.pipelines) {
        const stages = p.stages.map((s) => (typeof s === "string" ? s : s.name));
        lines.push(`   • ${p.name}: ${stages.join(" → ")}`);
      }
    }

    if (snap.workflows?.length) {
      lines.push(``, `⚡ Workflows (${snap.workflows.length}):`);
      for (const w of snap.workflows) lines.push(`   • ${w.name} (trigger: ${w.trigger})`);
    }

    if (snap.forms?.length) {
      lines.push(``, `📝 Forms (${snap.forms.length}):`);
      for (const f of snap.forms) lines.push(`   • ${f.name} (${f.fields.length} campos)`);
    }

    if (snap.knowledge_base?.initial_docs?.length) {
      lines.push(``, `📚 Knowledge Base (${snap.knowledge_base.initial_docs.length} docs):`);
      for (const d of snap.knowledge_base.initial_docs) lines.push(`   • ${d.title}`);
    }

    return NextResponse.json({ preview: lines.join("\n") });
  } catch (err) {
    return handleApiError(err, "/api/snapshots/preview");
  }
}

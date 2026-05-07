import fs from "node:fs";
import path from "node:path";
import { db } from "../db";
import { learningProposals, promptVersions } from "../db/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { resetCoreBridgeCache } from "../core-bridge";
import crypto from "node:crypto";

/**
 * Aplicador de Mejoras (Uroboros V2).
 * Aplica diffs unified-format a los archivos físicos de prompt.
 */
export async function applyProposal(proposalId: string, reviewerId: string, editedDiff?: string) {
  const proposal = await db.query.learningProposals.findFirst({
    where: eq(learningProposals.id, proposalId)
  });

  if (!proposal || proposal.status !== "pending") {
    throw new Error("Propuesta no válida o ya procesada.");
  }

  const targetFile = proposal.targetFile as "SOUL.md" | "GLOBAL_RULES.md" | "KNOWLEDGE.md";
  const assetsDir = process.env.AGENT_ASSETS_DIR || path.resolve(process.cwd(), "../../assets/agent");
  const targetPath = path.join(assetsDir, targetFile);

  if (!fs.existsSync(targetPath)) {
    throw new Error(`Archivo no encontrado: ${targetPath}`);
  }

  const currentContent = fs.readFileSync(targetPath, "utf-8");
  const diffToApply = editedDiff || proposal.diff;

  // 1. Aplicar el Diff (Implementación minimalista de patch)
  // Para Phase 21 V1, vamos a usar una estrategia de "FULL REPLACEMENT" si el diff 
  // es muy complejo, o intentar aplicar líneas. 
  // MEJOR: Pedimos a Gemini el contenido completo en el Proposer, o aplicamos el diff aquí.
  
  const newContent = applySimpleDiff(currentContent, diffToApply);

  // 2. Crear Backup Físico
  const backupPath = `${targetPath}.bak.${Date.now()}`;
  fs.writeFileSync(backupPath, currentContent);

  // 3. Persistir Nueva Versión en DB
  const lastVersion = await db.query.promptVersions.findFirst({
    where: eq(promptVersions.fileName, targetFile),
    orderBy: desc(promptVersions.version)
  });
  const newVersionNumber = (lastVersion?.version || 0) + 1;

  const [versionRecord] = await db.insert(promptVersions).values({
    fileName: targetFile,
    version: newVersionNumber,
    content: newContent,
    contentHash: crypto.createHash("sha256").update(newContent).digest("hex"),
    createdBy: reviewerId,
    isCurrent: true,
    changelog: proposal.rationale
  }).returning();

  // 4. Actualizar estado de versiones previas
  await db.update(promptVersions)
    .set({ isCurrent: false })
    .where(and(eq(promptVersions.fileName, targetFile), sql`${promptVersions.id} != ${versionRecord.id}`));

  // 5. Escribir Archivo Físico
  fs.writeFileSync(targetPath, newContent);

  // 6. Actualizar Propuesta
  await db.update(learningProposals)
    .set({
      status: "approved",
      reviewedBy: reviewerId,
      reviewedAt: new Date(),
      appliedVersionId: versionRecord.id
    })
    .where(eq(learningProposals.id, proposalId));

  // 7. Invalidar Caché del Bridge para recarga inmediata
  resetCoreBridgeCache();

  return versionRecord;
}

/**
 * Función auxiliar para aplicar diffs unified básicos.
 */
function applySimpleDiff(content: string, diff: string): string {
  const lines = content.split("\n");
  const diffLines = diff.split("\n");
  
  let result = [...lines];
  let offset = 0;

  for (let i = 0; i < diffLines.length; i++) {
    const line = diffLines[i];
    
    // Saltamos headers
    if (line.startsWith("---") || line.startsWith("+++")) continue;
    
    // Hunk header: @@ -start,len +start,len @@
    if (line.startsWith("@@")) {
      const match = line.match(/@@ -(\d+),?(\d*) \+(\d+),?(\d*) @@/);
      if (match) {
        // En un diff real, usaríamos esto para posicionarnos.
        // En esta versión simple, seguimos secuencialmente.
        continue;
      }
    }

    if (line.startsWith("-")) {
      const contentToRemove = line.slice(1);
      // Buscar la línea y removerla
      const index = result.findIndex((l, idx) => idx >= offset && l.trim() === contentToRemove.trim());
      if (index !== -1) {
        result.splice(index, 1);
        offset = index; // Movemos el cursor
      }
    } else if (line.startsWith("+")) {
      const contentToAdd = line.slice(1);
      // Insertar en la posición actual del offset
      result.splice(offset, 0, contentToAdd);
      offset++;
    } else if (line.startsWith(" ")) {
      // Línea de contexto, movemos el offset si coincide
      const context = line.slice(1);
      const index = result.findIndex((l, idx) => idx >= offset && l.trim() === context.trim());
      if (index !== -1) {
        offset = index + 1;
      }
    }
  }
  
  return result.join("\n");
}

/**
 * Lógica de Rollback
 */
export async function rollbackToVersion(versionId: string, reviewerId: string) {
  const version = await db.query.promptVersions.findFirst({
    where: eq(promptVersions.id, versionId)
  });

  if (!version) throw new Error("Versión no encontrada.");

  const assetsDir = process.env.AGENT_ASSETS_DIR || path.resolve(process.cwd(), "../../assets/agent");
  const targetPath = path.join(assetsDir, version.fileName);

  // Backup actual
  const currentContent = fs.readFileSync(targetPath, "utf-8");
  fs.writeFileSync(`${targetPath}.bak.rollback.${Date.now()}`, currentContent);

  // Escribir versión anterior
  fs.writeFileSync(targetPath, version.content);

  // Actualizar estados
  await db.update(promptVersions).set({ isCurrent: false }).where(eq(promptVersions.fileName, version.fileName));
  await db.update(promptVersions).set({ isCurrent: true }).where(eq(promptVersions.id, version.id));

  resetCoreBridgeCache();
  return true;
}

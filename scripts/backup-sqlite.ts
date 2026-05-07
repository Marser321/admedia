import { copyFileSync, mkdirSync, existsSync, readdirSync, statSync, unlinkSync } from "node:fs";
import path from "node:path";

/**
 * Script de Backup de SQLite (Phase 22).
 * Crea una copia del archivo de base de datos y mantiene una ventana de 30 días.
 */

const DB_PATH = path.resolve(process.cwd(), "apps/web/sqlite.db");
const BACKUP_DIR = path.resolve(process.cwd(), "backups");

async function runBackup() {
  console.log(`[Backup] Iniciando backup de ${DB_PATH}...`);

  if (!existsSync(DB_PATH)) {
    console.error(`[Backup] Error: El archivo de base de datos no existe en ${DB_PATH}`);
    process.exit(1);
  }

  if (!existsSync(BACKUP_DIR)) {
    mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const target = path.join(BACKUP_DIR, `sqlite-${stamp}.db`);

  try {
    copyFileSync(DB_PATH, target);
    console.log(`✅ [Backup] Creado con éxito: ${target}`);

    // Cleanup: mantener solo los últimos 30 backups
    const files = readdirSync(BACKUP_DIR)
      .filter((f) => f.startsWith("sqlite-"))
      .map((f) => ({ 
        name: f, 
        path: path.join(BACKUP_DIR, f),
        mtime: statSync(path.join(BACKUP_DIR, f)).mtime.getTime() 
      }))
      .sort((a, b) => b.mtime - a.mtime); // Descendente (más reciente primero)

    if (files.length > 30) {
      console.log(`[Backup] Limpiando backups antiguos (total: ${files.length})...`);
      files.slice(30).forEach((file) => {
        unlinkSync(file.path);
        console.log(`🗑️ [Backup] Eliminado: ${file.name}`);
      });
    }

  } catch (err) {
    console.error("[Backup] Error fatal:", err);
    process.exit(1);
  }
}

runBackup();

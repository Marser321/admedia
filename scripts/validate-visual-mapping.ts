import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

// Este script se ejecuta desde la raíz de app_inteligencia
const MANIFEST_PATH = path.resolve(process.cwd(), "apps/web/public/visual-mapping/manifest.json");
const PUBLIC_DIR = path.resolve(process.cwd(), "apps/web/public");

try {
  console.log(`🔍 Validando visual mapping en: ${MANIFEST_PATH}`);
  
  if (!existsSync(MANIFEST_PATH)) {
    console.error(`❌ Error: No se encontró manifest.json en ${MANIFEST_PATH}`);
    process.exit(1);
  }

  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf-8")) as {
    categories: Array<{ tutorials: Array<{ steps: Array<{ image: string }> }> }>;
  };

  const errors: string[] = [];
  let stepCount = 0;

  for (const cat of manifest.categories || []) {
    for (const tut of cat.tutorials || []) {
      for (const step of tut.steps || []) {
        stepCount++;
        const fullPath = path.join(PUBLIC_DIR, step.image);
        if (!existsSync(fullPath)) {
          errors.push(`❌ Faltante: ${step.image} (esperado en ${fullPath})`);
        }
      }
    }
  }

  if (errors.length > 0) {
    console.error(`\nVisual mapping validation FAILED (${errors.length} errores):`);
    errors.forEach((e) => console.error("  " + e));
    process.exit(1);
  }
  
  console.log(`\n✅ Visual mapping OK: los ${stepCount} paths del manifest existen como archivos.`);
} catch (error) {
  console.error("\nError al validar visual mapping:", error instanceof Error ? error.message : String(error));
  process.exit(1);
}

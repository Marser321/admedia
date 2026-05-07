"use client";

import { useState, useEffect } from "react";
import { useSnapshotDryRun } from "@/hooks/use-snapshot-dry-run";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Terminal, Save, AlertCircle, CheckCircle2, RotateCcw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { logger } from "@/lib/logger";

interface JsonOverrideEditorProps<T = unknown> {
  snapshotId: string;
  originalSchema: T;
  onApplyOverride?: (mergedSchema: T | unknown) => void;
}

export function JsonOverrideEditor<T>({ snapshotId, originalSchema, onApplyOverride }: JsonOverrideEditorProps<T>) {
  const [jsonText, setJsonText] = useState("{\n  \n}");
  const [isSaving, setIsSaving] = useState(false);
  const [isReseting, setIsReseting] = useState(false);
  const { simulate, isSimulating, errors, diffs, mergedSchema } = useSnapshotDryRun(originalSchema);

  // Cargar draft persistido al montar
  useEffect(() => {
    fetch(`/api/snapshots/${snapshotId}/draft`)
      .then(r => r.json())
      .then(data => {
        if (data.draft?.overrideJson) {
          setJsonText(data.draft.overrideJson);
          // Opcional: simular automáticamente si hay data
          simulate(data.draft.overrideJson);
        }
      })
      .catch(err => console.error("Error loading draft:", err));
  }, [snapshotId, simulate]);

  const handleSimulate = () => {
    simulate(jsonText);
  };

  const handleApply = async () => {
    if (errors) return;
    
    setIsSaving(true);
    try {
      const res = await fetch(`/api/snapshots/${snapshotId}/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ overrideJson: jsonText })
      });
      
      if (!res.ok) throw new Error("Error al persistir el draft");
      
      if (onApplyOverride) {
        onApplyOverride(mergedSchema);
      }
    } catch (err) {
      alert("Error al guardar: " + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    if (!confirm("¿Estás seguro de que deseas eliminar todos los overrides y volver al snapshot base?")) return;
    
    setIsReseting(true);
    try {
      await fetch(`/api/snapshots/${snapshotId}/draft`, { method: "DELETE" });
      setJsonText("{\n  \n}");
      simulate(""); // Clear simulation
      if (onApplyOverride) onApplyOverride(originalSchema);
    } catch (err) {
      alert("Error al resetear");
    } finally {
      setIsReseting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-slate-800 bg-slate-950 shadow-2xl">
        <CardHeader className="border-b border-slate-800 flex flex-row items-center justify-between">
          <CardTitle className="text-sm text-slate-400 flex items-center gap-2">
            <Terminal className="w-4 h-4 text-amber-500" />
            <span className="text-[10px] uppercase tracking-widest font-bold">Override JSON — {snapshotId}</span>
          </CardTitle>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={handleReset} disabled={isReseting} className="text-slate-500 hover:text-red-400">
              {isReseting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4 mr-2" />}
              Reset
            </Button>
            <Button size="sm" variant="outline" onClick={handleSimulate} disabled={isSimulating} className="bg-slate-900 text-slate-300 hover:text-white border-slate-700">
              {isSimulating ? "Simulando..." : "Simular Dry-Run"}
            </Button>
            <Button size="sm" onClick={handleApply} disabled={!!errors || isSimulating || isSaving || diffs === null} className="bg-indigo-600 hover:bg-indigo-700 text-white min-w-[100px]">
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              {isSaving ? "Guardando..." : "Aplicar"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0 relative">
          <textarea
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            className="w-full h-64 p-4 bg-transparent text-slate-300 font-mono text-xs border-none focus:ring-0 resize-y outline-none"
            spellCheck={false}
            placeholder='{ "custom_fields": [{ "name": "Nuevo Campo", "type": "TEXT" }] }'
          />
        </CardContent>
      </Card>

      {errors && (
        <Alert variant="destructive" className="bg-red-950 border-red-900 text-red-400">
          <AlertCircle className="h-4 w-4 text-red-500" />
          <AlertTitle>Error en el JSON</AlertTitle>
          <AlertDescription className="font-mono text-xs mt-1">{errors}</AlertDescription>
        </Alert>
      )}

      {diffs && Object.keys(diffs).length > 0 && (
        <Card className="border-indigo-100 bg-white shadow-sm">
          <CardHeader className="bg-indigo-50/50 border-b pb-3">
            <CardTitle className="text-sm text-indigo-900">Cambios Detectados (Dry-Run)</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-3">
              {Object.entries(diffs).map(([key, { oldValue, newValue }]) => (
                <div key={key} className="grid grid-cols-2 gap-4 text-xs p-3 rounded-xl border bg-slate-50/50">
                  <div>
                    <span className="font-bold text-slate-400 uppercase text-[10px] block mb-2 tracking-wider">Anterior ({key})</span>
                    <pre className="text-red-600 overflow-x-auto bg-red-50/50 p-2 rounded border border-red-100">{JSON.stringify(oldValue, null, 2)}</pre>
                  </div>
                  <div>
                    <span className="font-bold text-slate-400 uppercase text-[10px] block mb-2 tracking-wider">Nuevo ({key})</span>
                    <pre className="text-green-600 overflow-x-auto bg-green-50/50 p-2 rounded border border-green-100">{JSON.stringify(newValue, null, 2)}</pre>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      
      {diffs && Object.keys(diffs).length === 0 && !errors && (
        <Alert className="bg-green-50 border-green-200 text-green-800">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertTitle>Validación Exitosa</AlertTitle>
          <AlertDescription>El JSON es válido pero no se detectaron cambios estructurales.</AlertDescription>
        </Alert>
      )}
    </div>
  );
}

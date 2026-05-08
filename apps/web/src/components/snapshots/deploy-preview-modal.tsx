"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, AlertCircle, CheckCircle2, Plus, RefreshCw, Wrench } from "lucide-react";
import { DiffViewer, type DiffItem } from "./diff-viewer";

/**
 * Modal de pre-deploy:
 * - Al abrir: GET /api/snapshots/[id]/compare → carga diffs reales contra GHL
 * - Muestra 3 secciones: items a CREAR, ya EXISTENTES, MANUAL (workflows/forms)
 * - Botón "Confirmar Deploy" → llama onConfirm
 * - Botón "Cancelar" → cierra
 *
 * Usar desde la página de detalle de snapshot:
 *   <DeployPreviewModal
 *     open={openDeploy}
 *     onOpenChange={setOpenDeploy}
 *     snapshotId={id}
 *     snapshotName={snapshot.name}
 *     locationId={activeLocationId}
 *     onConfirm={() => handleActualDeploy()}
 *     deploying={deployLoading}
 *   />
 */
export interface DeployPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  snapshotId: string;
  snapshotName: string;
  /** locationId opcional para forzar la comparación contra una cuenta específica. */
  locationId?: string | null;
  onConfirm: () => void | Promise<void>;
  deploying?: boolean;
}

export function DeployPreviewModal({
  open,
  onOpenChange,
  snapshotId,
  snapshotName,
  locationId,
  onConfirm,
  deploying = false,
}: DeployPreviewModalProps) {
  const [diffs, setDiffs] = useState<DiffItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setDiffs(null);
    setError(null);

    const url = locationId
      ? `/api/snapshots/${encodeURIComponent(snapshotId)}/compare?locationId=${encodeURIComponent(locationId)}`
      : `/api/snapshots/${encodeURIComponent(snapshotId)}/compare`;

    fetch(url)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Compare falló (${res.status})`);
        return data;
      })
      .then((data: { diffs: DiffItem[] }) => {
        if (cancelled) return;
        setDiffs(data.diffs ?? []);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "No se pudo cargar la comparación");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, snapshotId, locationId]);

  const counts = {
    toCreate: diffs?.filter((d) => d.status === "missing").length ?? 0,
    existing: diffs?.filter((d) => d.status === "identical" || d.status === "mismatch").length ?? 0,
    manual: diffs?.filter((d) => d.type === "workflow" || d.type === "form").length ?? 0,
  };

  const hasChanges = counts.toCreate > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RefreshCw className="w-5 h-5 text-indigo-600" />
            Preview de Deploy: {snapshotName}
          </DialogTitle>
          <DialogDescription>
            {locationId
              ? `Comparando contra la sub-cuenta ${locationId}.`
              : "Comparando contra tu locationId activo."}{" "}
            Revisá qué se va a crear antes de confirmar.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          {loading && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
              <p className="text-sm text-slate-500">Calculando diff contra GHL…</p>
            </div>
          )}

          {error && (
            <div className="flex flex-col items-center justify-center py-12 gap-3 px-6 text-center">
              <AlertCircle className="w-8 h-8 text-red-500" />
              <p className="text-sm font-medium text-red-700">{error}</p>
              <p className="text-xs text-slate-500">
                Podés desplegar igual, pero NO sabremos qué items ya existían y cuáles se van a crear nuevos.
              </p>
            </div>
          )}

          {!loading && !error && diffs && (
            <div className="space-y-4 pr-2">
              {/* Resumen de counts */}
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                  <div className="flex items-center gap-2 text-emerald-700">
                    <Plus className="w-4 h-4" />
                    <span className="text-xs font-medium uppercase tracking-wide">A crear</span>
                  </div>
                  <p className="text-2xl font-bold text-emerald-900 mt-1">{counts.toCreate}</p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center gap-2 text-slate-600">
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="text-xs font-medium uppercase tracking-wide">Ya existen</span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{counts.existing}</p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-center gap-2 text-amber-700">
                    <Wrench className="w-4 h-4" />
                    <span className="text-xs font-medium uppercase tracking-wide">Manual</span>
                  </div>
                  <p className="text-2xl font-bold text-amber-900 mt-1">{counts.manual}</p>
                </div>
              </div>

              {/* Aviso si nada que crear */}
              {!hasChanges && (
                <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
                  ℹ️ Nada nuevo por crear vía API. El snapshot ya está aplicado total o parcialmente.
                  Si hay items manuales, igual podés ver las instrucciones después del deploy.
                </div>
              )}

              {/* Detalle completo */}
              <ScrollArea className="h-[400px] rounded-md border bg-slate-50/50 p-3">
                <DiffViewer diffs={diffs} snapshotName={snapshotName} />
              </ScrollArea>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={deploying}
          >
            Cancelar
          </Button>
          <Button
            onClick={() => onConfirm()}
            disabled={deploying || loading}
            className="bg-emerald-600 hover:bg-emerald-700"
          >
            {deploying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Desplegando…
              </>
            ) : (
              <>
                Confirmar Deploy
                {hasChanges ? ` (${counts.toCreate} items)` : ""}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Globe,
  Settings,
  Loader2,
  AlertCircle,
  ChevronDown,
  Check,
  Star,
  Trash2,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "sonner";

/**
 * Tarjeta del sidebar que muestra el `locationId` GHL activo + permite switch
 * rápido entre cuentas guardadas (T-33.1B).
 *
 * Cuentas:
 * - "Activa": la del usuario logueado (users.locationId + users.ghlAccessToken).
 * - "Guardadas": tabla saved_location, lista por usuario.
 *
 * Acciones:
 * - Click en card → abre Popover con lista + opciones.
 * - Click en una guardada → la activa (POST /api/settings/ghl/saved/[id]).
 * - "Guardar actual" → si la activa NO está aún en la lista, la persiste.
 * - "Ir a configuración" → /settings.
 */
type CurrentSettings = {
  locationId: string;
  hasKey: boolean;
  source: "stored" | "env" | string;
};

type SavedLocation = {
  id: string;
  locationId: string;
  label: string;
  isActive: boolean;
  hasKey: boolean;
  createdAt: string | number | null;
  lastUsedAt: string | number | null;
};

export function ActiveClientCard({ locale }: { locale: string }) {
  const [current, setCurrent] = useState<CurrentSettings | null>(null);
  const [saved, setSaved] = useState<SavedLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [curRes, savedRes] = await Promise.all([
        fetch("/api/settings/ghl/current"),
        fetch("/api/settings/ghl/saved"),
      ]);
      const curJson = await curRes.json();
      if (!curRes.ok) throw new Error(curJson.error || "Error cargando current");
      // saved puede 404/500 si la migración no se aplicó aún — degradar gracefully
      const savedJson = savedRes.ok ? await savedRes.json() : { saved: [] };
      const savedList: SavedLocation[] = savedJson.saved ?? [];
      setCurrent(curJson);
      setSaved(savedList);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function activateSaved(id: string, label: string) {
    setBusy(id);
    try {
      const res = await fetch(`/api/settings/ghl/saved/${encodeURIComponent(id)}`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo activar");
      toast.success(`Activado: ${label}`, {
        description: `Ahora trabajás contra ${json.activated.locationId}`,
      });
      await refresh();
    } catch (err: unknown) {
      toast.error("No se pudo cambiar de cuenta", {
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setBusy(null);
    }
  }

  async function deleteSaved(id: string, label: string) {
    if (!confirm(`¿Eliminar "${label}" de tus cuentas guardadas?`)) return;
    setBusy(id);
    try {
      const res = await fetch(`/api/settings/ghl/saved/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo eliminar");
      toast.success("Eliminada", { description: label });
      await refresh();
    } catch (err: unknown) {
      toast.error("No se pudo eliminar", {
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setBusy(null);
    }
  }

  async function saveCurrentAsNew() {
    if (!current?.locationId) return;
    const label = prompt(
      "Etiqueta para esta cuenta (ej: 'Cliente migratorio'):",
      current.locationId,
    );
    if (!label) return;
    setBusy("__save_current__");
    try {
      const res = await fetch("/api/settings/ghl/saved", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locationId: current.locationId,
          label,
          setActive: false,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "No se pudo guardar");
      toast.success("Cuenta guardada", { description: label });
      await refresh();
    } catch (err: unknown) {
      toast.error("No se pudo guardar", {
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setBusy(null);
    }
  }

  const settingsHref = `/${locale}/settings`;
  const isConfigured = current?.locationId && current.locationId !== "all" && current.hasKey;
  const currentInSaved = saved.some((s) => s.locationId === current?.locationId);

  return (
    <div className="mx-3 my-3 rounded-xl border border-slate-700/40 bg-slate-900/40 text-[11px]">
      <Popover>
        <PopoverTrigger
          className={cn(
            "w-full p-3 text-left transition-colors hover:bg-slate-800/30 rounded-xl",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40",
          )}
          aria-label="Cambiar cliente activo"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500 flex items-center gap-1">
              <Globe className="w-3 h-3" />
              Cliente activo
            </span>
            <ChevronDown className="w-3 h-3 text-slate-500" />
          </div>

          {loading && (
            <div className="flex items-center gap-2 text-slate-500 py-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>Cargando…</span>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-1.5 text-red-400 py-1">
              <AlertCircle className="w-3 h-3" />
              <span className="truncate">{error}</span>
            </div>
          )}

          {!loading && !error && current && (
            <div className="space-y-1.5">
              <div
                className={cn(
                  "font-mono text-[11px] truncate",
                  isConfigured ? "text-emerald-300" : "text-slate-400 italic",
                )}
                title={current.locationId || "(sin configurar)"}
              >
                {current.locationId || "—"}
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    "inline-block w-1.5 h-1.5 rounded-full",
                    isConfigured
                      ? "bg-emerald-400 shadow-[0_0_6px_rgba(74,222,128,0.6)]"
                      : "bg-slate-600",
                  )}
                />
                <span className="text-[10px] text-slate-500">
                  {current.hasKey
                    ? current.source === "stored"
                      ? "Key del usuario"
                      : "Key del sistema"
                    : "Sin API key"}
                </span>
                {saved.length > 0 && (
                  <span className="ml-auto text-[10px] text-indigo-400">
                    {saved.length} guardada{saved.length !== 1 ? "s" : ""}
                  </span>
                )}
              </div>
            </div>
          )}
        </PopoverTrigger>

        <PopoverContent align="start" sideOffset={8} className="w-80 max-h-[70vh] overflow-auto bg-white">
          <div className="space-y-2">
            <div className="px-1 pb-1 border-b border-slate-200">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
                Cuentas guardadas
              </p>
              {saved.length === 0 && (
                <p className="text-xs text-slate-500 italic mt-1">
                  Todavía no guardaste ninguna. Configurá una en{" "}
                  <Link href={settingsHref} className="text-indigo-600 hover:underline">
                    /settings
                  </Link>{" "}
                  y guardala desde aquí.
                </p>
              )}
            </div>

            {saved.map((s) => (
              <div
                key={s.id}
                className={cn(
                  "flex items-center gap-2 p-2 rounded-md hover:bg-slate-100 group",
                  s.isActive && "bg-emerald-50",
                )}
              >
                <button
                  type="button"
                  onClick={() => !s.isActive && activateSaved(s.id, s.label)}
                  disabled={s.isActive || busy === s.id}
                  className="flex-1 text-left disabled:cursor-default"
                >
                  <div className="flex items-center gap-1.5">
                    {s.isActive ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Star className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-400" />
                    )}
                    <span
                      className={cn(
                        "text-xs font-medium truncate",
                        s.isActive ? "text-emerald-800" : "text-slate-700",
                      )}
                    >
                      {s.label}
                    </span>
                    {!s.hasKey && (
                      <span className="text-[9px] text-amber-600">(sin key)</span>
                    )}
                  </div>
                  <p className="text-[10px] font-mono text-slate-500 truncate ml-5">
                    {s.locationId}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => deleteSaved(s.id, s.label)}
                  disabled={busy === s.id}
                  className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label={`Eliminar ${s.label}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            <div className="pt-2 border-t border-slate-200 flex flex-col gap-1.5">
              {current && isConfigured && !currentInSaved && (
                <button
                  type="button"
                  onClick={saveCurrentAsNew}
                  disabled={busy === "__save_current__"}
                  className="flex items-center gap-2 p-2 rounded-md hover:bg-indigo-50 text-xs text-indigo-700"
                >
                  {busy === "__save_current__" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  Guardar cuenta actual ({current.locationId})
                </button>
              )}
              <Link
                href={settingsHref}
                className="flex items-center gap-2 p-2 rounded-md hover:bg-slate-100 text-xs text-slate-700"
              >
                <Settings className="w-3.5 h-3.5" />
                Ir a configuración
              </Link>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

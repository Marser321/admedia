"use client";

import { useState } from "react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription, 
  DialogFooter,
  DialogTrigger
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Package, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";

export function ImportUrlDialog() {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [nameOverride, setNameOverride] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const router = useRouter();

  async function handleImport() {
    setLoading(true);
    setStatus("idle");
    try {
      const res = await fetch("/api/snapshots/import", {
        method: "POST",
        body: JSON.stringify({ url, nameOverride }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Error al importar");

      setStatus("success");
      setTimeout(() => {
        setOpen(false);
        router.refresh();
        router.push(`/snapshots/${data.snapshotId}`);
      }, 1500);
    } catch (err: any) {
      setStatus("error");
      setErrorMessage(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={
        <Button
          className="bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[10px] uppercase tracking-[0.25em] px-6 h-10 rounded-xl shadow-lg shadow-indigo-100 transition-gpu flex items-center gap-2"
        >
          <Package className="w-3.5 h-3.5" />
          Importar URL
        </Button>
      } />
      <DialogContent className="sm:max-w-[425px] rounded-[32px] p-8 border-none shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black text-slate-950 tracking-tight">Importar Snapshot</DialogTitle>
          <DialogDescription className="text-slate-500 font-medium mt-1">
            Carga una configuración desde un archivo JSON/YAML externo (GHL Share o GitHub).
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="url" className="text-[10px] font-black uppercase tracking-widest text-slate-400">URL del Snapshot</Label>
            <Input
              id="url"
              placeholder="https://raw.githubusercontent.com/.../snapshot.yaml"
              className="rounded-xl border-slate-200 bg-slate-50/50 h-11 text-sm"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={loading || status === "success"}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="name" className="text-[10px] font-black uppercase tracking-widest text-slate-400">Nombre Personalizado (Opcional)</Label>
            <Input
              id="name"
              placeholder="Mi Snapshot Importado"
              className="rounded-xl border-slate-200 bg-slate-50/50 h-11 text-sm"
              value={nameOverride}
              onChange={(e) => setNameOverride(e.target.value)}
              disabled={loading || status === "success"}
            />
          </div>

          {status === "success" && (
            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-center gap-3 text-emerald-700 animate-in zoom-in-95 duration-300">
              <CheckCircle2 className="w-5 h-5" />
              <span className="text-sm font-bold">¡Importación exitosa! Redirigiendo...</span>
            </div>
          )}

          {status === "error" && (
            <div className="p-4 bg-red-50 rounded-2xl border border-red-100 flex items-center gap-3 text-red-700 animate-in shake duration-500">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span className="text-xs font-bold leading-relaxed">{errorMessage}</span>
            </div>
          )}
        </div>

        <DialogFooter className="mt-4">
          <Button
            type="submit"
            onClick={handleImport}
            disabled={loading || !url || status === "success"}
            className="w-full bg-slate-950 hover:bg-black text-white font-black text-[10px] uppercase tracking-[0.25em] h-12 rounded-xl shadow-xl shadow-slate-200"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Empezar Importación"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

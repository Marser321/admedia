"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Package, 
  Layers, 
  Tag, 
  GitBranch, 
  Zap, 
  FileText, 
  BookOpen, 
  Loader2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  ChevronRight,
  Pencil,
  Trash2,
  ShieldAlert
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ImportUrlDialog } from "@/components/snapshots/import-url-dialog";

type SnapshotInfo = {
  id: string;
  name: string;
  description: string;
  version: number;
  kind: "base" | "custom";
  resources: {
    custom_fields: number;
    tags: number;
    pipelines: number;
    workflows: number;
    forms: number;
    kb_docs: number;
  };
};

const resourceIcons: Record<string, React.ElementType> = {
  custom_fields: Layers,
  tags: Tag,
  pipelines: GitBranch,
  workflows: Zap,
  forms: FileText,
  kb_docs: BookOpen,
};

const resourceLabels: Record<string, string> = {
  custom_fields: "Fields",
  tags: "Tags",
  pipelines: "Pipelines",
  workflows: "Workflows",
  forms: "Forms",
  kb_docs: "KB Docs",
};

export default function SnapshotsPage() {
  const router = useRouter();
  const { locale } = useParams<{ locale: string }>();
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"all" | "base" | "custom">("all");
  const localized = (path: string) => `/${locale}${path}`;
  const visibleSnapshots = snapshots.filter((snapshot) => tab === "all" || snapshot.kind === tab);

  useEffect(() => {
    fetch("/api/snapshots/list")
      .then((r) => {
        if (!r.ok) throw new Error(`Error ${r.status} al cargar snapshots`);
        return r.json();
      })
      .then((data) => {
        setSnapshots(data.snapshots || []);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "No se pudo cargar el catalogo");
        setLoading(false);
      });
  }, []);

  async function handleDelete(id: string) {
    if (!confirm("¿Eliminar este snapshot personalizado? Esta acción no se puede deshacer.")) return;
    try {
      const res = await fetch(`/api/snapshots/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      if (res.ok) {
        setSnapshots((prev) => prev.filter((s) => s.id !== id));
      } else {
        const data = await res.json().catch(() => ({}));
        alert(`Error al eliminar: ${data.error || res.status}`);
      }
    } catch (error) {
      alert("Error de red al intentar eliminar el snapshot.");
    }
  }

  return (
    <main className="min-h-full bg-[#f8fafc] flex flex-col">
      {/* Header Premium con Estilo de Catálogo */}
      <div className="p-8 md:p-12 border-b bg-white sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-indigo-600 font-bold text-[10px] uppercase tracking-[0.25em]">
              <Package className="w-3.5 h-3.5" />
              Librería de Activos
            </div>
            <h1 className="text-4xl font-black text-slate-950 tracking-tight flex items-center gap-3">
              Catálogo de Snapshots
            </h1>
            <p className="text-slate-500 text-sm max-w-lg leading-relaxed font-medium">
              Soluciones empaquetadas por industria. Automatiza la configuración de tus subcuentas GHL en segundos.
            </p>
          </div>
          
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              className="border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100 font-black text-[10px] uppercase tracking-[0.25em] px-6 h-10 rounded-xl transition-gpu flex items-center gap-2"
              onClick={() => router.push(localized("/snapshots/audit"))}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Auditar Estado (Drift)
            </Button>

            <ImportUrlDialog />

            <div className="flex bg-slate-100 p-1 rounded-xl">
              <Button 
                variant={tab === 'all' ? 'secondary' : 'ghost'} 
                size="sm" 
                className={cn("text-[10px] font-black uppercase h-8 px-4 rounded-lg", tab === 'all' && "bg-white shadow-sm")}
                onClick={() => setTab('all')}
              >
                Todos
              </Button>
              <Button 
                variant={tab === 'base' ? 'secondary' : 'ghost'} 
                size="sm" 
                className={cn("text-[10px] font-black uppercase h-8 px-4 rounded-lg", tab === 'base' && "bg-white shadow-sm")}
                onClick={() => setTab('base')}
              >
                Catálogo
              </Button>
              <Button 
                variant={tab === 'custom' ? 'secondary' : 'ghost'} 
                size="sm" 
                className={cn("text-[10px] font-black uppercase h-8 px-4 rounded-lg", tab === 'custom' && "bg-white shadow-sm")}
                onClick={() => setTab('custom')}
              >
                Personalizados
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 p-6 md:p-12 bg-gradient-to-b from-white to-transparent">
        <div className="max-w-6xl mx-auto">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-64 rounded-[32px] bg-slate-100/50 border border-slate-200/40 animate-pulse" />
              ))}
            </div>
          ) : error ? (
            <div className="text-center py-24 text-slate-500 bg-white rounded-[32px] border border-red-100 shadow-sm">
              <ShieldAlert className="w-12 h-12 mx-auto mb-4 text-red-400" />
              <p className="text-lg font-black text-slate-950 uppercase tracking-tight">No se pudo cargar el catalogo</p>
              <p className="text-sm font-medium mt-2">{error}</p>
              <Button variant="outline" className="mt-6" onClick={() => window.location.reload()}>
                Reintentar
              </Button>
            </div>
          ) : visibleSnapshots.length === 0 ? (
            <div className="text-center py-24 text-slate-400 bg-white rounded-[32px] border-2 border-dashed border-slate-200 shadow-sm">
              <Sparkles className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p className="text-lg font-black text-slate-950 uppercase tracking-tight">Sin snapshots para este filtro</p>
              <p className="text-sm font-medium mt-2">Cambia el filtro o importa una URL para crear un snapshot personalizado.</p>
            </div>
          ) : (
            <div className="grid gap-8 md:grid-cols-2">
              {visibleSnapshots.map((snap) => (
                <Card key={snap.id} className={cn(
                  "group transition-gpu-200 hover:shadow-xl border-slate-200/60 overflow-hidden bg-white rounded-[32px] flex flex-col relative gpu-layer",
                  snap.kind === 'custom' && "ring-1 ring-indigo-500/20"
                )}>
                  <CardHeader className="p-8 pb-4">
                    <div className="flex justify-between items-start mb-4">
                      <div className={cn(
                        "w-12 h-12 rounded-2xl shadow-xl flex items-center justify-center text-white",
                        snap.kind === 'base' ? "bg-indigo-600 shadow-indigo-200" : "bg-emerald-600 shadow-emerald-200"
                      )}>
                         {snap.kind === 'base' ? <ShieldCheck className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
                      </div>
                      <div className="flex gap-2">
                        {snap.kind === 'custom' && (
                          <Badge className="bg-emerald-50 text-emerald-600 border-none font-black text-[10px] px-3 py-1 uppercase tracking-widest">
                            Personalizado
                          </Badge>
                        )}
                        <Badge variant="secondary" className="bg-slate-100 text-slate-500 border-none font-black text-[10px] px-3 py-1 uppercase tracking-widest">
                          v{snap.version}.0
                        </Badge>
                      </div>
                    </div>
                    <CardTitle className="text-2xl font-black text-slate-950 tracking-tight group-hover:text-indigo-600 transition-colors">
                       {snap.name}
                    </CardTitle>
                    <CardDescription className="text-slate-500 leading-relaxed text-sm font-medium mt-2 line-clamp-2">
                      {snap.description}
                    </CardDescription>
                  </CardHeader>
                  
                  <CardContent className="px-8 pb-8 flex-1">
                    <div className="grid grid-cols-3 gap-3">
                      {Object.entries(snap.resources).map(([key, count]) => {
                        if (count === 0) return null;
                        const Icon = resourceIcons[key] || Package;
                        return (
                          <div key={key} className="flex flex-col items-start gap-1 p-3 rounded-[20px] bg-slate-50/50 border border-slate-100 group-hover:bg-indigo-50/30 transition-gpu-200">
                            <Icon className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 transition-gpu" />
                            <div className="mt-1">
                               <span className="text-sm font-black text-slate-900 block leading-none">{count}</span>
                               <span className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">{resourceLabels[key]}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                  
                  <CardFooter className="p-6 bg-slate-50/50 border-t border-slate-100/50 flex flex-wrap gap-4">
                    <Button
                      variant="ghost"
                      className="flex-1 min-w-[120px] bg-white border border-slate-200 text-slate-600 font-black text-[10px] uppercase tracking-[0.15em] hover:bg-slate-50 h-11 rounded-2xl shadow-sm transition-gpu"
                      onClick={() => router.push(localized(`/snapshots/${snap.id}`))}
                    >
                      <BookOpen className="w-3.5 h-3.5 mr-2 text-slate-400" /> 
                      Detalles
                    </Button>
                    <Button
                      className="flex-1 min-w-[120px] bg-slate-950 hover:bg-black text-white font-black text-[10px] uppercase tracking-[0.15em] h-11 rounded-2xl shadow-xl shadow-slate-200 transition-gpu group/btn"
                      onClick={() => router.push(localized(`/snapshots/${snap.id}?action=deploy`))}
                    >
                      <Zap className="w-3.5 h-3.5 mr-2 text-amber-400 fill-amber-400" /> 
                      Instalar
                    </Button>

                    <Button
                      variant="ghost"
                      className="w-full bg-indigo-50/50 text-indigo-600 border border-indigo-100 font-black text-[10px] uppercase tracking-[0.15em] hover:bg-indigo-100/50 h-11 rounded-2xl transition-gpu mt-2"
                      onClick={() => router.push(localized(`/snapshots/${snap.id}?action=diff`))}
                    >
                      <GitBranch className="w-3.5 h-3.5 mr-2" /> 
                      Simular Cambios (Diff)
                    </Button>

                    {snap.kind === "custom" && (
                      <div className="w-full flex gap-2 mt-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 border-slate-200 text-slate-600 font-black text-[10px] uppercase tracking-[0.15em] h-9 rounded-xl"
                          onClick={() => router.push(localized(`/snapshots/${encodeURIComponent(snap.id)}/edit`))}
                        >
                          <Pencil className="w-3 h-3 mr-1" />
                          Editar
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1 border-red-100 text-red-600 hover:bg-red-50 font-black text-[10px] uppercase tracking-[0.15em] h-9 rounded-xl"
                          onClick={() => handleDelete(snap.id)}
                        >
                          <Trash2 className="w-3 h-3 mr-1" />
                          Eliminar
                        </Button>
                      </div>
                    )}
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
          
          {!loading && snapshots.length === 0 && (
            <div className="text-center py-32 text-slate-400 bg-white rounded-[40px] border-2 border-dashed border-slate-200 shadow-sm">
              <Sparkles className="w-16 h-16 mx-auto mb-6 opacity-10" />
              <p className="text-xl font-black text-slate-950 uppercase tracking-tighter">Catálogo en preparación</p>
              <p className="text-sm font-medium mt-1">Estamos curando las mejores soluciones para ti.</p>
              <Button variant="link" className="mt-4 text-indigo-600 font-bold uppercase text-[10px] tracking-widest">
                Contactar soporte
              </Button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

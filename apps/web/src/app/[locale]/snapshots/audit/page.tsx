"use client";

import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  ShieldAlert, 
  ShieldCheck, 
  Loader2, 
  ArrowLeft, 
  AlertTriangle,
  History,
  Activity,
  Zap
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { DiffViewer, type DiffItem } from "@/components/snapshots/diff-viewer";
import { cn } from "@/lib/utils";

export default function AuditPage() {
  const router = useRouter();
  const { locale } = useParams<{ locale: string }>();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    healthy: boolean;
    lastDeployment: { snapshotName: string; snapshotId: string; date: string | number };
    drift: DiffItem[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const localized = (path: string) => `/${locale}${path}`;

  async function runAudit() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/snapshots/drift");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Error al auditar");
      setData(json);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error desconocido al auditar");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runAudit();
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-4">
        <Loader2 className="w-10 h-10 animate-spin text-amber-500" />
        <p className="text-slate-500 font-medium italic">Escaneando GHL en busca de desviaciones...</p>
      </div>
    );
  }

  return (
    <main className="p-8 md:p-12 bg-slate-50 min-h-screen">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => router.push(localized("/snapshots"))} className="-ml-2">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver
          </Button>
          <Button variant="outline" size="sm" onClick={runAudit} className="text-[10px] font-black uppercase tracking-widest">
            Re-Auditar
          </Button>
        </div>

        {error || !data ? (
          <Card className="border-red-100 bg-red-50/50">
            <CardContent className="p-12 text-center flex flex-col items-center gap-4">
              <AlertTriangle className="w-12 h-12 text-red-500" />
              <h2 className="text-xl font-bold text-red-900">Error de Auditoría</h2>
              <p className="text-red-700 max-w-md">{error ?? "La auditoria no devolvio datos."}</p>
              <Button onClick={() => router.push(localized("/snapshots"))}>Volver a Snapshots</Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-3xl font-black text-slate-950 tracking-tight flex items-center gap-3">
                  Salud del Sistema (Drift)
                  {data.healthy ? (
                    <ShieldCheck className="w-8 h-8 text-emerald-500" />
                  ) : (
                    <ShieldAlert className="w-8 h-8 text-amber-500" />
                  )}
                </h1>
                <p className="text-slate-500 font-medium mt-1">Comparativa entre el último despliegue y el estado actual de GHL.</p>
              </div>
              <Badge className={cn(
                "px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-widest",
                data.healthy ? "bg-emerald-500 text-white" : "bg-amber-500 text-white"
              )}>
                {data.healthy ? "Sincronizado" : "Desviación Detectada"}
              </Badge>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <Card className="rounded-[32px] border-none shadow-sm bg-white overflow-hidden">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <History className="w-3.5 h-3.5" />
                    Último Despliegue
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-lg font-black text-slate-900">{data.lastDeployment.snapshotName}</p>
                  <p className="text-xs font-bold text-slate-400 mt-1">
                    Instalado el {new Date(data.lastDeployment.date).toLocaleDateString()} a las {new Date(data.lastDeployment.date).toLocaleTimeString()}
                  </p>
                  <div className="mt-4 flex gap-2">
                    <Badge variant="outline" className="text-[10px] font-mono">{data.lastDeployment.snapshotId}</Badge>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-[32px] border-none shadow-sm bg-white overflow-hidden">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5" />
                    Resumen de Estado
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex items-center justify-between">
                   <div>
                     <p className="text-2xl font-black text-slate-900">{data.drift.length}</p>
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Items con Desvío</p>
                   </div>
                   {!data.healthy && (
                     <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl">
                       <Zap className="w-3 h-3 mr-2" />
                       Fix Automático
                     </Button>
                   )}
                </CardContent>
              </Card>
            </div>

            <div className="bg-white rounded-[40px] p-8 border border-slate-200/60 shadow-xl">
              {data.healthy ? (
                <div className="py-12 text-center space-y-4">
                  <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mx-auto">
                    <ShieldCheck className="w-10 h-10 text-emerald-500" />
                  </div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">Todo en orden</h2>
                  <p className="text-slate-500 font-medium max-w-sm mx-auto">Tu configuración de GHL coincide exactamente con lo esperado por el snapshot.</p>
                </div>
              ) : (
                <DiffViewer diffs={data.drift} snapshotName={data.lastDeployment.snapshotName} />
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

"use client";

import { useState, useEffect } from "react";
import { 
  HeartPulse, 
  Activity, 
  ShieldCheck, 
  AlertCircle, 
  RefreshCcw, 
  Clock,
  Terminal,
  ChevronRight,
  Search,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Zap,
  Sparkles,
  BrainCircuit
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SmokeResult {
  skillName: string;
  status: "ok" | "skipped" | "error";
  category: "read" | "write_skipped";
  durationMs: number;
  error?: string;
}

interface SmokeReport {
  ok: boolean;
  results?: SmokeResult[];
  summary?: {
    total: number;
    ok: number;
    errored: number;
    skipped: number;
    timestamp?: string;
    locationId?: string;
  };
  totals?: { total: number; ok: number; error: number; skipped: number };
  lastRunAt?: string;
}

interface PrecisionReportRow {
  closeReason: string;
  total: number;
  approved: number | null;
  rejected: number | null;
  wrongTrigger: number | null;
  processed: number;
  precision: number;
  recommendation: "REVISE_THRESHOLD" | "STABLE" | "MONITOR";
}

interface PrecisionData {
  report: PrecisionReportRow[];
  summary: { totalExtracted: number; averagePrecision: number };
  warning?: string;
}

export default function HealthPage() {
  const [data, setData] = useState<SmokeReport | null>(null);
  const [precisionData, setPrecisionData] = useState<PrecisionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const fetchData = async () => {
    try {
      const [smokeRes, precisionRes] = await Promise.all([
        fetch("/api/admin/smoke"),
        fetch("/api/admin/auto-lesson-precision")
      ]);
      
      const smokeJson = await smokeRes.json();
      const precisionJson = await precisionRes.json();
      
      setData(smokeJson);
      setPrecisionData(precisionJson);
    } catch (err) {
      console.error("Error fetching health data:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Polling cada 30s
    return () => clearInterval(interval);
  }, []);

  const runSmoke = async () => {
    setRefreshing(true);
    try {
      await fetch("/api/admin/smoke", { method: "POST" });
      // Esperar un poco y refrescar
      setTimeout(fetchData, 2000);
    } catch (err) {
      console.error("Error running smoke test:", err);
      setRefreshing(false);
    }
  };

  const filtered = (data?.results || []).filter((r: SmokeResult) => 
    r.skillName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-[#f8fafc] p-6 md:p-10 flex flex-col">
      <div className="max-w-6xl mx-auto w-full space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-indigo-600 font-bold text-[10px] uppercase tracking-[0.25em]">
              <HeartPulse className="w-3.5 h-3.5" />
              Health Monitoring
            </div>
            <h1 className="text-4xl font-black text-slate-950 tracking-tight">Estado de Salud GHL</h1>
            <p className="text-slate-500 text-sm font-medium">Validación en tiempo real de la conectividad con la API de GoHighLevel.</p>
          </div>
          
          <div className="flex items-center gap-3">
             <div className="text-right hidden md:block">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Última ejecución</p>
                <p className="text-sm font-black text-slate-900">
                   {data?.summary?.timestamp ? new Date(data.summary.timestamp).toLocaleString() : "Nunca"}
                </p>
             </div>
             <Button 
               onClick={runSmoke} 
               disabled={refreshing}
               className="h-12 px-6 bg-slate-950 hover:bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-slate-200"
             >
                <RefreshCcw className={cn("w-4 h-4 mr-2", refreshing && "animate-spin")} />
                Ejecutar Smoke Test
             </Button>
          </div>
        </header>

        {/* Summary Grid */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card className="bg-white border-slate-200 rounded-[24px] p-6 shadow-sm">
             <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Total Skills</p>
             <h3 className="text-3xl font-black text-slate-950">{data?.summary?.total || 0}</h3>
          </Card>
          <Card className="bg-white border-slate-200 rounded-[24px] p-6 shadow-sm border-l-4 border-l-emerald-500">
             <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Operativas</p>
             <h3 className="text-3xl font-black text-emerald-600">{data?.summary?.ok || 0}</h3>
          </Card>
          <Card className="bg-white border-slate-200 rounded-[24px] p-6 shadow-sm border-l-4 border-l-rose-500">
             <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Con Error</p>
             <h3 className="text-3xl font-black text-rose-600">{data?.summary?.errored || 0}</h3>
          </Card>
          <Card className="bg-white border-slate-200 rounded-[24px] p-6 shadow-sm border-l-4 border-l-slate-300">
             <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Omitidas (Write)</p>
             <h3 className="text-3xl font-black text-slate-400">{data?.summary?.skipped || 0}</h3>
          </Card>
        </div>

        {/* Results Table */}
        <Card className="bg-white border-slate-200 rounded-[32px] shadow-sm overflow-hidden flex flex-col">
           <div className="p-6 border-b bg-slate-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                 <Terminal className="w-5 h-5 text-slate-400" />
                 <span className="text-sm font-black uppercase tracking-widest text-slate-950">Detalle por Skill</span>
              </div>
              <div className="relative w-full md:w-80">
                 <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                 <Input 
                   placeholder="Buscar skill..." 
                   className="pl-11 h-10 bg-white border-slate-200 rounded-xl text-xs font-bold"
                   value={search}
                   onChange={(e) => setSearch(e.target.value)}
                 />
              </div>
           </div>

           <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                 <thead>
                    <tr className="bg-slate-50/50 text-[10px] font-black uppercase tracking-widest text-slate-400 border-b">
                       <th className="px-8 py-4">Skill</th>
                       <th className="px-8 py-4">Categoría</th>
                       <th className="px-8 py-4">Estado</th>
                       <th className="px-8 py-4">Duración</th>
                       <th className="px-8 py-4">Detalle</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100">
                    {filtered.map((r: SmokeResult) => (
                      <tr key={r.skillName} className="group hover:bg-slate-50/50 transition-colors">
                         <td className="px-8 py-5">
                            <span className="text-sm font-bold text-slate-900">{r.skillName}</span>
                         </td>
                         <td className="px-8 py-5">
                            <Badge variant="outline" className="text-[9px] uppercase font-black py-0 h-5 border-slate-200 text-slate-400">
                               {r.category === 'read' ? 'Lectura' : 'Escritura'}
                            </Badge>
                         </td>
                         <td className="px-8 py-5">
                            {r.status === 'ok' ? (
                              <div className="flex items-center gap-2 text-emerald-600">
                                 <CheckCircle2 className="w-4 h-4" />
                                 <span className="text-xs font-black uppercase tracking-tighter">Healthy</span>
                              </div>
                            ) : r.status === 'error' ? (
                              <div className="flex items-center gap-2 text-rose-600">
                                 <XCircle className="w-4 h-4" />
                                 <span className="text-xs font-black uppercase tracking-tighter">Error</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 text-slate-400">
                                 <HelpCircle className="w-4 h-4" />
                                 <span className="text-xs font-black uppercase tracking-tighter">Skipped</span>
                              </div>
                            )}
                         </td>
                         <td className="px-8 py-5 text-xs font-mono text-slate-400">
                            {r.durationMs > 0 ? `${r.durationMs}ms` : "-"}
                         </td>
                         <td className="px-8 py-5">
                            {r.error ? (
                              <p className="text-[10px] font-bold text-rose-500 max-w-xs truncate" title={r.error}>
                                 {r.error}
                              </p>
                            ) : (
                              <span className="text-[10px] font-bold text-slate-300">—</span>
                            )}
                         </td>
                      </tr>
                    ))}
                 </tbody>
              </table>
           </div>

            {filtered.length === 0 && (
             <div className="p-20 text-center text-slate-400">
                <Activity className="w-12 h-12 mx-auto mb-4 opacity-10" />
                <p className="text-sm font-bold uppercase tracking-widest">No se encontraron resultados</p>
             </div>
            )}
         </Card>

        {/* Uroboros Efficiency Section */}
        <section className="space-y-6 pt-10">
          <div className="flex items-center gap-2 text-purple-600 font-bold text-[10px] uppercase tracking-[0.25em]">
            <Sparkles className="w-3.5 h-3.5" />
            Ouroboros Intelligence
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="bg-white border-slate-200 rounded-[32px] shadow-sm overflow-hidden border-t-4 border-t-purple-500">
              <CardHeader className="p-6 pb-2">
                <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                  <Zap className="w-4 h-4 text-purple-500" />
                  Precisión de Heurística
                </CardTitle>
                <CardDescription className="text-xs font-medium">
                  Relación entre lecciones extraídas automáticamente y aprobación humana.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-slate-50/50 text-[9px] font-black uppercase tracking-widest text-slate-400 border-b">
                        <th className="px-6 py-3">Razón de Cierre</th>
                        <th className="px-6 py-3">Procesadas</th>
                        <th className="px-6 py-3">Precisión</th>
                        <th className="px-6 py-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {precisionData?.report?.map((r) => (
                        <tr key={r.closeReason} className="text-xs font-bold">
                          <td className="px-6 py-4 text-slate-900 uppercase tracking-tighter">{r.closeReason}</td>
                          <td className="px-6 py-4 text-slate-500">{r.processed}</td>
                          <td className="px-6 py-4">
                            <span className={cn(
                              r.precision > 0.8 ? "text-emerald-600" : r.precision > 0.5 ? "text-amber-600" : "text-rose-600"
                            )}>
                              {Math.round(r.precision * 100)}%
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <Badge variant="outline" className={cn(
                              "text-[8px] uppercase font-black px-1.5 h-4 border-none",
                              r.recommendation === 'STABLE' ? "bg-emerald-50 text-emerald-700" : 
                              r.recommendation === 'MONITOR' ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"
                            )}>
                              {r.recommendation}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                      {(!precisionData?.report || precisionData.report.length === 0) && (
                        <tr>
                          <td colSpan={4} className="px-6 py-10 text-center text-slate-300 italic">Sin datos de métricas acumulados</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white border-slate-200 rounded-[32px] shadow-sm p-6 flex flex-col justify-center items-center text-center space-y-4">
               <div className="w-16 h-16 rounded-full bg-purple-50 flex items-center justify-center text-purple-600">
                  <BrainCircuit className="w-8 h-8" />
               </div>
               <div>
                  <h4 className="text-lg font-black text-slate-900">IA Self-Improvement</h4>
                  <p className="text-xs text-slate-500 max-w-[240px] mx-auto font-medium leading-relaxed">
                    Precisión global: <span className="text-purple-600 font-bold">{(precisionData?.summary?.averagePrecision ?? 0) * 100}%</span>.
                    El sistema ajusta automáticamente sus umbrales basados en el feedback de los curadores.
                  </p>
               </div>
               <div className="pt-2 w-full max-w-[200px]">
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                     <div 
                       className="h-full bg-purple-500 transition-all duration-1000" 
                       style={{ width: `${(precisionData?.summary?.averagePrecision || 0) * 100}%` }} 
                     />
                  </div>
               </div>
            </Card>
          </div>
        </section>
      </div>
    </main>
  );
}

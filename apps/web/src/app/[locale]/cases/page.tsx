"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Search, Filter, AlertCircle, Inbox, Clock, ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAppState } from "@/context/AppStateContext";

interface CaseDTO {
  id: string;
  title: string;
  locationId: string;
  userId: string;
  createdAt: string;
  lastMessageAt: string;
  messageCount: number;
}

export default function CasesPage() {
  const router = useRouter();
  const params = useParams<{ locale?: string }>();
  const locale = params.locale ?? "es";
  const [search, setSearch] = useState("");
  const [cases, setCases] = useState<CaseDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { locationId } = useAppState();

  useEffect(() => {
    let url = "/api/cases";
    if (locationId && locationId !== "all") {
      url += `?locationId=${locationId}`;
    }

    setLoading(true);
    setError(null);
    fetch(url)
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          throw new Error(data.error || "No se pudo cargar la bandeja de casos.");
        }
        return data;
      })
      .then((data) => {
        setCases(data.cases || []);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching cases:", err);
        setError(err instanceof Error ? err.message : "No se pudo cargar la bandeja de casos.");
        setLoading(false);
      });
  }, [locationId]);

  const filtered = cases.filter(c => 
    c.title.toLowerCase().includes(search.toLowerCase()) || 
    c.locationId.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="min-h-full bg-[#f8fafc] flex flex-col">
      {/* Header Premium */}
      <div className="p-8 md:p-12 border-b bg-white sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-indigo-600 font-bold text-[10px] uppercase tracking-[0.25em]">
              <Inbox className="w-3.5 h-3.5" />
              Gestión Operativa
            </div>
            <div className="flex items-center gap-3">
              <h1 className="text-4xl font-black text-slate-950 tracking-tight">
                Bandeja de Casos
              </h1>
              <Badge aria-label={`${filtered.length} casos visibles`} className="bg-indigo-600 text-white border-none font-black text-xs px-2.5">
                {filtered.length}
              </Badge>
            </div>
            <p className="text-slate-500 text-sm max-w-lg leading-relaxed">
              Supervisa las interacciones en tiempo real entre el agente y tus clientes de GHL.
            </p>
          </div>
          
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input 
                placeholder="Filtrar por cliente, mensaje o tag..." 
                className="pl-11 h-12 bg-slate-50/50 border-slate-200 rounded-2xl focus:ring-indigo-500/10 transition-gpu text-sm font-medium"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button variant="outline" className="h-12 w-12 rounded-2xl border-slate-200 bg-white hover:bg-slate-50 p-0">
              <Filter className="w-4 h-4 text-slate-600" />
            </Button>
          </div>
        </div>
      </div>

      {/* Lista de Casos */}
      <div className="flex-1 p-6 md:p-12 bg-gradient-to-b from-white to-transparent">
        <div className="max-w-6xl mx-auto grid gap-3">
          {error && (
            <div className="rounded-[28px] border border-rose-100 bg-rose-50 p-5 text-rose-900 shadow-sm flex items-start gap-4">
              <div className="w-10 h-10 rounded-2xl bg-white text-rose-600 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-black uppercase tracking-widest">No pudimos cargar los casos</p>
                <p className="text-sm font-bold mt-1">{error}</p>
              </div>
            </div>
          )}

          {loading ? (
             <div className="flex flex-col items-center justify-center py-20 animate-pulse">
                <div className="w-12 h-12 rounded-full bg-slate-200 mb-4" />
                <div className="h-4 w-32 bg-slate-200 rounded" />
             </div>
          ) : !error && filtered.map((item) => (
            <Card key={item.id} onClick={() => router.push(`/${locale}/cases/${item.id}`)} className={cn(
              "group transition-gpu-200 hover:shadow-xl border-slate-200/60 overflow-hidden cursor-pointer relative gpu-layer",
              "bg-white/40 opacity-90"
            )}>
              <div className="flex items-center p-6 gap-6">
                <div className="relative shrink-0">
                  <Avatar className="w-14 h-14 border-2 border-white shadow-lg">
                    <AvatarFallback className={cn(
                      "font-bold text-lg",
                      "bg-slate-100 text-slate-500"
                    )}>
                      {item.title.charAt(0)}
                    </AvatarFallback>
                  </Avatar>
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <h3 className={cn(
                        "text-base tracking-tight",
                        "font-bold text-slate-700"
                      )}>
                        {item.title}
                      </h3>
                      <Badge variant="outline" className="text-[10px] uppercase font-bold text-slate-400 py-0 h-4 border-slate-100">
                         {item.locationId}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-bold uppercase tracking-widest">
                       <Clock className="w-3 h-3" />
                       {new Date(item.lastMessageAt).toLocaleDateString()}
                    </div>
                  </div>
                  
                  <div className="relative">
                    <p className={cn(
                      "text-sm leading-relaxed truncate pr-10",
                      "text-slate-500"
                    )}>
                      ID: {item.id} • Mensajes: {item.messageCount}
                    </p>
                    <div className="absolute right-0 top-0 h-full w-20 bg-gradient-to-l from-white to-transparent pointer-events-none group-hover:from-indigo-50/10 transition-gpu" />
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <Badge variant="secondary" className="text-[9px] px-2 py-0.5 bg-slate-100 text-slate-500 font-bold border-none uppercase tracking-wider">
                      {item.userId === 'bot' ? 'automated' : 'manual'}
                    </Badge>
                  </div>
                </div>

                <div className="shrink-0 flex items-center">
                  <div className="w-10 h-10 rounded-full bg-slate-50 group-hover:bg-indigo-600 transition-gpu-200 flex items-center justify-center group-hover:scale-110 shadow-sm border border-slate-100 gpu-layer">
                    <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-white" />
                  </div>
                </div>
              </div>
            </Card>
          ))}

          {!loading && !error && filtered.length === 0 && (
            <div className="flex flex-col items-center justify-center py-32 text-slate-400 bg-slate-50/50 rounded-[40px] border-2 border-dashed border-slate-200">
              <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center mb-6">
                <Inbox className="w-10 h-10 opacity-30" />
              </div>
              <p className="text-xl font-bold text-slate-900">Bandeja despejada</p>
              <p className="text-sm font-medium opacity-60 mt-1">No hay casos activos que requieran atención inmediata.</p>
              <Button variant="link" onClick={() => setSearch("")} className="mt-4 text-indigo-600 font-bold uppercase text-[10px] tracking-widest">
                Limpiar filtros
              </Button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

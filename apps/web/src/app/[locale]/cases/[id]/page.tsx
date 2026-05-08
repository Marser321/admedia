"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { 
  ArrowLeft, 
  MessageSquare, 
  Terminal,
  Clock,
  User,
  Bot,
  Activity,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Loader2
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface Message {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  createdAt: string;
}

interface ActionLog {
  id: string;
  type: string;
  status: string;
  method?: string;
  endpoint?: string;
  duration?: number;
  createdAt: string;
}

interface Conversation {
  id: string;
  title: string | null;
  locationId: string;
  userId: string;
  createdAt: string | number | null;
  lastMessageAt: string | number | null;
  closedAt?: string | number | null;
  closeReason?: string | null;
}

interface CaseDetailData {
  conversation: Conversation;
  messages: Message[];
  actionLogs: ActionLog[];
}

export default function CaseDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [data, setData] = useState<CaseDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractStatus, setExtractStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    fetch(`/api/cases/${id}`)
      .then(async (r) => {
        const res = await r.json().catch(() => ({}));
        if (!r.ok) {
          throw new Error(res.error || "No se pudo cargar el detalle del caso.");
        }
        return res;
      })
      .then((res) => {
        setData(res);
        setError(null);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching case detail:", err);
        setError(err instanceof Error ? err.message : "No se pudo cargar el detalle del caso.");
        setLoading(false);
      });
  }, [id]);

  const handleExtractLesson = async () => {
    setExtracting(true);
    setExtractStatus(null);
    try {
      const res = await fetch("/api/lessons/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: id }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || "No se pudo extraer la leccion del caso.");
      }
      setExtractStatus({
        type: "success",
        message: payload.skipped
          ? payload.message || "El caso fue revisado y no genero una leccion util."
          : "Leccion candidata creada para revision en Cerebro.",
      });
    } catch (err) {
      setExtractStatus({
        type: "error",
        message: err instanceof Error ? err.message : "No se pudo extraer la leccion del caso.",
      });
    } finally {
      setExtracting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f8fafc]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-indigo-600/20 border-t-indigo-600 animate-spin" />
          <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Cargando Historia...</p>
        </div>
      </div>
    );
  }

  if (error || !data?.conversation) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f8fafc]">
        <Card className="max-w-md border-rose-100 bg-white p-8 text-center shadow-xl shadow-slate-200/60">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <XCircle className="w-6 h-6" />
          </div>
          <p className="text-xl font-black text-slate-950">Caso no disponible</p>
          <p className="mt-2 text-sm font-medium text-slate-500">
            {error || "No encontramos la conversacion solicitada."}
          </p>
          <Button className="mt-6 rounded-xl bg-slate-900 px-6 font-bold text-white" onClick={() => router.back()}>
            Volver
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <main className="h-screen bg-[#f8fafc] flex flex-col overflow-hidden">
      {/* Top Header */}
      <div className="px-6 py-4 border-b bg-white/80 backdrop-blur-md flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-xl hover:bg-slate-100">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Button>
          <Separator orientation="vertical" className="h-6" />
          <div>
            <h1 className="text-lg font-black text-slate-950 tracking-tight">{data.conversation.title}</h1>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">ID: {id} • {data.conversation.locationId}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
           <Button variant="outline" className="rounded-xl border-slate-200 text-slate-600 font-bold text-xs h-10">
              Exportar
           </Button>
           <Button
             className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs h-10 px-6"
             onClick={handleExtractLesson}
             disabled={extracting}
           >
              {extracting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
              Cerrar y Extraer Leccion
           </Button>
        </div>
      </div>

      {extractStatus && (
        <div className={cn(
          "mx-6 mt-4 rounded-2xl border p-4 text-sm font-bold flex items-start gap-3",
          extractStatus.type === "success"
            ? "bg-emerald-50 text-emerald-900 border-emerald-100"
            : "bg-rose-50 text-rose-900 border-rose-100"
        )}>
          {extractStatus.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <span>{extractStatus.message}</span>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        {/* Chat Section */}
        <div className="flex-1 flex flex-col bg-white/40 border-r overflow-hidden">
           <div className="p-4 border-b bg-white/40 flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-600" />
              <span className="text-xs font-black uppercase tracking-widest text-slate-950">Historial de Chat</span>
           </div>
           
           <ScrollArea className="flex-1 p-6">
              <div className="max-w-3xl mx-auto space-y-6">
                 {data.messages.map((msg) => (
                   <div key={msg.id} className={cn(
                     "flex flex-col",
                     msg.role === 'user' ? "items-end" : "items-start"
                   )}>
                      <div className={cn(
                        "max-w-[85%] rounded-2xl p-4 shadow-sm relative",
                        msg.role === 'user' 
                          ? "bg-indigo-600 text-white rounded-tr-none" 
                          : "bg-white text-slate-900 border border-slate-100 rounded-tl-none"
                      )}>
                         <div className="flex items-center gap-2 mb-1 opacity-60">
                            {msg.role === 'assistant' ? <Bot className="w-3 h-3" /> : <User className="w-3 h-3" />}
                            <span className="text-[10px] font-black uppercase tracking-tighter">
                               {msg.role === 'assistant' ? 'AI Agent' : 'Cliente'}
                            </span>
                         </div>
                         <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                         <div className="mt-2 text-[9px] opacity-40 font-bold text-right">
                            {new Date(msg.createdAt).toLocaleTimeString()}
                         </div>
                      </div>
                   </div>
                 ))}
                 
                 {data.messages.length === 0 && (
                   <div className="py-20 text-center opacity-30 italic text-slate-500">
                      No hay mensajes registrados.
                   </div>
                 )}
              </div>
           </ScrollArea>
        </div>

        {/* Action Logs Panel */}
        <div className="w-96 flex flex-col bg-white overflow-hidden">
           <div className="p-4 border-b bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                 <Terminal className="w-4 h-4 text-slate-600" />
                 <span className="text-xs font-black uppercase tracking-widest text-slate-950">Logs de Ejecución</span>
              </div>
              <Badge variant="secondary" className="bg-slate-200 text-slate-600 font-bold text-[10px]">
                 {data.actionLogs.length}
              </Badge>
           </div>

           <ScrollArea className="flex-1">
              <div className="p-4 space-y-3">
                 {data.actionLogs.map((log) => (
                   <div key={log.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 hover:bg-slate-50 transition-colors group">
                      <div className="flex items-start justify-between mb-2">
                         <div className="flex items-center gap-2">
                            {log.status === 'success' ? (
                              <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
                            ) : log.status === 'error' ? (
                              <div className="w-2 h-2 rounded-full bg-rose-500" />
                            ) : (
                              <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                            )}
                            <span className="text-[11px] font-black text-slate-950 uppercase tracking-tight">{log.type}</span>
                         </div>
                         <span className="text-[9px] font-bold text-slate-400">{new Date(log.createdAt).toLocaleTimeString()}</span>
                      </div>
                      
                      <div className="space-y-1">
                         <div className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                            <Badge className="bg-slate-200 text-slate-700 py-0 h-4 border-none text-[9px] font-black">
                               {log.method || 'EXEC'}
                            </Badge>
                            <span className="truncate max-w-[150px]">{log.endpoint || 'Internal Skill'}</span>
                         </div>
                         {log.duration && (
                           <div className="text-[9px] text-slate-400 font-bold flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              {log.duration}ms
                           </div>
                         )}
                      </div>
                      
                      <div className="mt-3 flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                         <Button variant="ghost" size="sm" className="h-6 text-[10px] font-black uppercase text-indigo-600 hover:text-indigo-700 p-0">
                            Ver Detalle <ExternalLink className="w-3 h-3 ml-1" />
                         </Button>
                      </div>
                   </div>
                 ))}
                 
                 {data.actionLogs.length === 0 && (
                   <div className="py-10 text-center opacity-30 italic text-slate-400 text-xs">
                      No se registraron acciones.
                   </div>
                 )}
              </div>
           </ScrollArea>
           
           <div className="p-4 bg-slate-950 text-white shrink-0">
              <div className="flex items-center gap-2 mb-2">
                 <Activity className="w-3.5 h-3.5 text-indigo-400" />
                 <span className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-400">Estado del Sistema</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold">
                 <span>Latency Avg</span>
                 <span className="text-emerald-400">142ms</span>
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold mt-1">
                 <span>Errors (24h)</span>
                 <span className="text-slate-400">0</span>
              </div>
           </div>
        </div>
      </div>
    </main>
  );
}

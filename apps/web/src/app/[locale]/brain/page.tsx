"use client";

import { useState, useEffect } from "react";
import { 
  BrainCircuit, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Check, 
  X, 
  Lightbulb, 
  Target, 
  Info,
  ArrowRight,
  Pencil,
  Tag,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Zap,
  ShieldCheck,
  History,
  User
} from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useAppState } from "@/context/AppStateContext";

type Lesson = {
  id: number;
  title: string;
  problem: string;
  context: string;
  stepsApplied: string[];
  skillsUsed: string[];
  outcome: string;
  risks: string[];
  tags: string[];
  visibility: "private" | "cross-tenant";
  confidence: number;
  sourceConversationId: string | null;
  createdAt: string;
  status: "pending" | "approved" | "rejected";
  autoMetric?: {
    closeReason: string;
    semanticSignals: string[];
    curatorAction: string | null;
  } | null;
};

export default function BrainPage() {
  const { locationId, viewMode } = useAppState();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<Partial<Lesson>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | "manual" | "auto">("all");
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchLessons = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/lessons");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "No se pudo cargar la base de aprendizaje.");
      }
      setLessons(data.lessons || []);
      if (data.warning) {
        setError(data.warning);
      }
    } catch (e) {
      console.error("Failed to fetch lessons", e);
      setError(e instanceof Error ? e.message : "No se pudo cargar la base de aprendizaje.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLessons(); }, []);

  const handleAction = async (lessonId: number, action: "approve" | "reject" | "wrong_trigger") => {
    setActionLoading(lessonId);
    try {
      const res = await fetch("/api/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, lessonId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "No se pudo actualizar la leccion.");
      }
      setLessons(prev => prev.map(l => l.id === lessonId ? { ...l, status: action === "approve" ? "approved" : "rejected" } : l));
      setError(null);
    } catch (e) {
      console.error("Action failed", e);
      setError(e instanceof Error ? e.message : "No se pudo actualizar la leccion.");
    } finally {
      setActionLoading(null);
    }
  };

  const startEditing = (lesson: Lesson) => {
    setEditingId(lesson.id);
    setEditDraft({ title: lesson.title, problem: lesson.problem, outcome: lesson.outcome });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    setActionLoading(editingId);
    try {
      const res = await fetch("/api/lessons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", lessonId: editingId, updates: editDraft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "No se pudo guardar la leccion.");
      }
      setLessons(prev => prev.map(l => l.id === editingId ? { ...l, ...editDraft } : l));
      setEditingId(null);
      setEditDraft({});
      setError(null);
    } catch (e) {
      console.error("Save failed", e);
      setError(e instanceof Error ? e.message : "No se pudo guardar la leccion.");
    } finally {
      setActionLoading(null);
    }
  };

  const filteredLessons = lessons.filter(l => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      if (!l.title.toLowerCase().includes(term) && 
          !l.problem.toLowerCase().includes(term) && 
          !l.tags.some(t => t.toLowerCase().includes(term))) {
        return false;
      }
    }
    if (sourceFilter === "manual") return !l.autoMetric;
    if (sourceFilter === "auto") return !!l.autoMetric;
    return true;
  });

  const pending = filteredLessons.filter(l => l.status === "pending");
  const approved = filteredLessons.filter(l => l.status === "approved");
  const rejected = filteredLessons.filter(l => l.status === "rejected");

  const renderLessonCard = (lesson: Lesson, status: "pending" | "approved" | "rejected") => {
    const isEditing = editingId === lesson.id;
    const isActioning = actionLoading === lesson.id;

    return (
      <Card key={lesson.id} className="border border-slate-200/60 shadow-sm hover:shadow-xl transition-gpu-200 group bg-white rounded-2xl overflow-hidden gpu-layer">
        <CardHeader className="p-5 pb-2 space-y-2">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <div className={cn(
                "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                status === "approved" ? "bg-emerald-50 text-emerald-600" : status === "rejected" ? "bg-slate-50 text-slate-400" : "bg-amber-50 text-amber-600"
              )}>
                <Lightbulb className="w-4 h-4" />
              </div>
              {isEditing ? (
                <Input 
                  value={editDraft.title || ""} 
                  onChange={(e) => setEditDraft(d => ({ ...d, title: e.target.value }))}
                  className="h-8 text-sm font-bold border-indigo-200 focus:ring-indigo-500/20"
                />
              ) : (
                <CardTitle className="text-sm font-extrabold text-slate-900 leading-snug truncate">{lesson.title}</CardTitle>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0 ml-3">
              {lesson.autoMetric && (
                <Badge variant="outline" className="text-[9px] font-black h-5 bg-purple-50 text-purple-700 border-purple-100 flex items-center gap-1">
                  <RefreshCw className="w-2.5 h-2.5" />
                  🤖 AUTO
                </Badge>
              )}
              <Badge variant="secondary" className="text-[10px] font-black h-5 bg-indigo-50 text-indigo-700 border-indigo-100">
                {lesson.confidence}%
              </Badge>
              {status === "pending" && !isEditing && (
                <Button variant="ghost" size="icon" className="w-7 h-7 hover:bg-indigo-50" onClick={() => startEditing(lesson)}>
                  <Pencil className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-5 pt-1 pb-4 space-y-4">
          {isEditing ? (
            <textarea 
              value={editDraft.problem || ""}
              onChange={(e) => setEditDraft(d => ({ ...d, problem: e.target.value }))}
              className="w-full text-xs border border-indigo-100 rounded-xl p-3 min-h-[80px] resize-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-400 focus:outline-none transition-gpu font-medium"
            />
          ) : (
            <p className="text-xs text-slate-600 leading-relaxed font-medium">{lesson.problem}</p>
          )}
          
          {viewMode === "dev" && (
            <div className="space-y-3 p-3 bg-slate-50/50 rounded-xl border border-slate-100">
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Traza de Ejecución</p>
              <div className="space-y-1.5">
                {lesson.stepsApplied.slice(0, 3).map((step, i) => (
                  <div key={i} className="flex items-start gap-2 text-[10px] text-slate-500 font-medium leading-tight">
                    <CheckCircle2 className="w-3 h-3 text-indigo-400 mt-0.5" />
                    <span>{step}</span>
                  </div>
                ))}
                {lesson.stepsApplied.length > 3 && (
                  <p className="text-[9px] text-indigo-500 font-bold ml-5">+{lesson.stepsApplied.length - 3} pasos adicionales</p>
                )}
              </div>
            </div>
          )}

          {lesson.outcome && (
            <div className="flex items-start gap-2.5 p-3 bg-emerald-50/40 rounded-xl border border-emerald-100/50">
              <Zap className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />
              {isEditing ? (
                <Input 
                  value={editDraft.outcome || ""}
                  onChange={(e) => setEditDraft(d => ({ ...d, outcome: e.target.value }))}
                  className="h-7 text-[10px] bg-white"
                />
              ) : (
                <p className="text-[10px] font-bold text-emerald-800 leading-relaxed italic">"{lesson.outcome}"</p>
              )}
            </div>
          )}
          
          <div className="flex flex-wrap gap-1.5">
            {lesson.tags.map(tag => (
              <Badge key={tag} variant="outline" className="text-[9px] px-2 py-0.5 h-auto bg-white text-slate-500 border-slate-200 font-bold tracking-tighter">
                #{tag}
              </Badge>
            ))}
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1.5">
               {lesson.visibility === "cross-tenant" ? (
                 <ShieldCheck className="w-3 h-3 text-indigo-500" />
               ) : (
                 <User className="w-3 h-3 text-slate-400" />
               )}
               <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                 {lesson.visibility === "cross-tenant" ? "Global Hub" : "Private Node"}
               </span>
            </div>
            <p className="text-[10px] text-slate-400 font-bold">{new Date(lesson.createdAt).toLocaleDateString("es", { day: '2-digit', month: 'short' })}</p>
          </div>

          {lesson.autoMetric && status === "pending" && (
            <div className="pt-2 border-t border-dashed border-slate-100">
               <p className="text-[9px] text-slate-400 font-medium">
                 Extracción por <b>{lesson.autoMetric.closeReason}</b>. 
                 Evidencia: {lesson.autoMetric.semanticSignals.join(", ")}
               </p>
            </div>
          )}
        </CardContent>
        
        {isEditing && (
          <CardFooter className="p-3 pt-0 flex gap-2 border-t bg-indigo-50/30">
            <Button variant="ghost" size="sm" className="flex-1 h-9 text-[11px] font-bold uppercase tracking-wider" onClick={() => { setEditingId(null); setEditDraft({}); }}>
              Cancelar
            </Button>
            <Button className="flex-1 h-9 bg-indigo-600 hover:bg-indigo-700 text-[11px] font-bold uppercase tracking-wider shadow-lg shadow-indigo-200" onClick={saveEdit} disabled={isActioning}>
              {isActioning ? <Loader2 className="w-3 h-3 animate-spin mr-2" /> : <Save className="w-3 h-3 mr-2" />}
              Guardar
            </Button>
          </CardFooter>
        )}

        {status === "pending" && !isEditing && (
          <CardFooter className="p-3 pt-0 flex flex-col gap-2 border-t bg-slate-50/50">
            <div className="flex gap-2 w-full">
              <Button 
                variant="outline" 
                size="sm" 
                className="flex-1 border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 h-9 text-[10px] font-bold uppercase tracking-widest rounded-xl transition-gpu"
                onClick={() => handleAction(lesson.id, "reject")}
                disabled={isActioning}
              >
                {isActioning ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3 h-3 mr-2" />}
                Ignorar
              </Button>
              <Button 
                size="sm" 
                className="flex-1 bg-slate-900 hover:bg-black text-white h-9 text-[10px] font-bold uppercase tracking-widest rounded-xl shadow-lg transition-gpu"
                onClick={() => handleAction(lesson.id, "approve")}
                disabled={isActioning}
              >
                {isActioning ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3 mr-2" />}
                Cuidar
              </Button>
            </div>
            {lesson.autoMetric && (
              <Button 
                variant="ghost" 
                size="sm" 
                className="w-full text-[9px] text-slate-400 hover:text-amber-600 font-black uppercase tracking-[0.1em] h-6 rounded-lg"
                onClick={() => handleAction(lesson.id, "wrong_trigger")}
                disabled={isActioning}
              >
                ¿Trigger Incorrecto?
              </Button>
            )}
          </CardFooter>
        )}
      </Card>
    );
  };

  const renderColumn = (title: string, items: Lesson[], status: "pending" | "approved" | "rejected", icon: React.ReactNode, countColor: string) => (
    <div className="flex flex-col h-[70vh] rounded-[32px] border border-slate-200/60 bg-slate-50/40 overflow-hidden shadow-sm">
      <div className="p-5 bg-white border-b border-slate-100 flex justify-between items-center sticky top-0 z-10">
        <h2 className="font-black flex items-center gap-2.5 text-slate-900 uppercase tracking-[0.15em] text-[11px]">
          {icon}
          {title}
        </h2>
        <Badge className={cn("text-[10px] font-black h-5 px-2.5 border-none", countColor)}>
          {items.length}
        </Badge>
      </div>
      
      <div className="flex-1 p-4 overflow-y-auto space-y-4 custom-scrollbar">
        {items.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 text-sm italic py-20 opacity-40">
            <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
               <History className="w-8 h-8 stroke-1" />
            </div>
            <span className="font-bold uppercase tracking-widest text-[10px]">Sin actividad</span>
          </div>
        )}
        {items.map(lesson => renderLessonCard(lesson, status))}
      </div>
    </div>
  );

  return (
    <div className="p-8 md:p-12 min-h-full flex flex-col bg-[#f8fafc]">
      
      {/* Header Institucional con Stats */}
      <header className="mb-10 shrink-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="flex items-center gap-6">
            <div className="relative group">
              <div className="absolute -inset-1 bg-gradient-to-r from-indigo-600 to-blue-600 rounded-[24px] blur opacity-25 group-hover:opacity-50 transition-gpu"></div>
              <div className="relative p-4 bg-slate-900 rounded-[20px] shadow-2xl">
                <BrainCircuit className="w-10 h-10 text-white" />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-indigo-600 font-bold text-[10px] uppercase tracking-[0.3em]">
                <Sparkles className="w-3.5 h-3.5" />
                Ciclo Ouroboros Activo
              </div>
              <h1 className="text-4xl font-black text-slate-950 tracking-tighter">
                Cerebro Estratégico
              </h1>
              <p className="text-slate-500 text-sm font-medium">Memoria de largo plazo y auto-mejora continua de la agencia.</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center p-1 bg-white border border-slate-200 rounded-2xl shadow-sm">
               <Button 
                 variant={sourceFilter === "all" ? "default" : "ghost"} 
                 size="sm" 
                 className="text-[10px] font-black uppercase tracking-widest h-9 px-4 rounded-xl"
                 onClick={() => setSourceFilter("all")}
               >
                 Todos
               </Button>
               <Button 
                 variant={sourceFilter === "manual" ? "default" : "ghost"} 
                 size="sm" 
                 className="text-[10px] font-black uppercase tracking-widest h-9 px-4 rounded-xl"
                 onClick={() => setSourceFilter("manual")}
               >
                 ✋ Manual
               </Button>
               <Button 
                 variant={sourceFilter === "auto" ? "default" : "ghost"} 
                 size="sm" 
                 className="text-[10px] font-black uppercase tracking-widest h-9 px-4 rounded-xl"
                 onClick={() => setSourceFilter("auto")}
               >
                 🤖 Auto
               </Button>
            </div>
            <div className="relative w-full md:w-64">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input 
                placeholder="Buscar..." 
                className="pl-12 h-11 bg-white border-slate-200 rounded-[18px] text-xs font-medium shadow-sm transition-gpu focus:ring-4 focus:ring-indigo-500/5"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button 
               variant="outline" 
               className="h-11 w-11 rounded-[18px] border-slate-200 bg-white hover:bg-slate-50 shadow-sm" 
               onClick={fetchLessons} 
               disabled={loading}
            >
              <RefreshCw className={cn("w-4 h-4 text-slate-600", loading && "animate-spin")} />
            </Button>
          </div>
        </div>

        {error && (
          <div className="mt-8 p-4 bg-amber-50 border border-amber-100 rounded-[24px] flex items-start gap-4 shadow-sm shadow-amber-100">
             <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-amber-600 shrink-0">
               <Info className="w-5 h-5" />
             </div>
             <div>
               <p className="text-xs font-black text-amber-950 uppercase tracking-widest">Aviso de aprendizaje</p>
               <p className="text-[11px] text-amber-700 font-bold mt-1">{error}</p>
             </div>
          </div>
        )}

        {pending.some(l => l.autoMetric) && (
          <div className="mt-8 p-4 bg-purple-50 border border-purple-100 rounded-[24px] flex items-center justify-between shadow-sm shadow-purple-100 animate-in fade-in slide-in-from-top-4">
             <div className="flex items-center gap-4">
               <div className="w-10 h-10 rounded-xl bg-purple-100 flex items-center justify-center text-purple-600">
                 <Sparkles className="w-5 h-5" />
               </div>
               <div>
                 <p className="text-xs font-black text-purple-950 uppercase tracking-widest">Nuevas Lecciones Sugeridas</p>
                 <p className="text-[11px] text-purple-600 font-bold">El ciclo Uroboros ha extraído {pending.filter(l => l.autoMetric).length} lecciones automáticamente para tu revisión.</p>
               </div>
             </div>
             <Button variant="outline" className="bg-white border-purple-200 text-purple-700 font-black text-[10px] uppercase tracking-widest h-9 px-6 rounded-xl hover:bg-purple-100 transition-colors" onClick={() => setSourceFilter("auto")}>
               Ver Sugeridas
             </Button>
          </div>
        )}

        {/* Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-10">
           {[
             { label: "Lecciones Totales", val: lessons.length, icon: BrainCircuit, color: "text-indigo-600", bg: "bg-indigo-50" },
             { label: "Pendientes", val: pending.length, icon: Clock, color: "text-amber-600", bg: "bg-amber-50" },
             { label: "Conocimiento Vivo", val: approved.length, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
             { label: "Confianza Promedio", val: "94.2%", icon: Zap, color: "text-blue-600", bg: "bg-blue-50" },
           ].map((stat, i) => (
             <div key={i} className="bg-white p-5 rounded-[24px] border border-slate-200/60 shadow-sm flex items-center gap-4 transition-gpu hover:shadow-md">
                <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-inner", stat.bg)}>
                   <stat.icon className={cn("w-6 h-6", stat.color)} />
                </div>
                <div>
                   <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">{stat.label}</p>
                   <p className="text-xl font-black text-slate-900">{stat.val}</p>
                </div>
             </div>
           ))}
        </div>
      </header>

      {/* Kanban Board */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 h-full">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex flex-col h-full rounded-[32px] bg-slate-100/50 border border-slate-200/40 animate-pulse overflow-hidden">
                 <div className="h-16 bg-white border-b" />
                 <div className="p-5 space-y-5">
                   <div className="h-40 bg-white/60 rounded-3xl shadow-sm" />
                   <div className="h-40 bg-white/60 rounded-3xl shadow-sm" />
                 </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 h-full">
            {renderColumn("Propuestas Pendientes", pending, "pending", <Clock className="w-4 h-4 text-amber-500" />, "bg-amber-100 text-amber-700")}
            {renderColumn("Base de Conocimiento", approved, "approved", <CheckCircle2 className="w-4 h-4 text-emerald-500" />, "bg-emerald-100 text-emerald-700")}
            {renderColumn("Historial / Archivo", rejected, "rejected", <History className="w-4 h-4 text-slate-500" />, "bg-slate-200 text-slate-700")}
          </div>
        )}
      </div>
    </div>
  );
}

function Save(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" />
      <polyline points="7 3 7 8 15 8" />
    </svg>
  )
}

"use client";

import { useEffect, useState } from "react";
import { 
  Plus, 
  Trash2, 
  Check, 
  Code2, 
  Sparkles,
  AlertTriangle,
  Clock
} from "lucide-react";

interface SkillSuggestion {
  id: string;
  description: string;
  suggestedName: string;
  ghlEndpointGuess: string | null;
  userRequestExcerpt: string;
  source: "agent_self_reported" | "error_pattern" | "no_tool_call_pattern";
  occurrences: number;
  status: "pending" | "approved" | "rejected" | "implemented";
  createdAt: string;
}

interface ScaffoldResult {
  filename: string;
  content: string;
  testContent: string;
  registryPatch: string;
}

export default function SkillGapsPage() {
  const [suggestions, setSuggestions] = useState<SkillSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [scaffold, setScaffold] = useState<ScaffoldResult | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    fetchSuggestions();
  }, []);

  const fetchSuggestions = async () => {
    try {
      const res = await fetch("/api/admin/skill-gaps");
      const data = await res.json();
      setSuggestions(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (id: string, status: string) => {
    await fetch(`/api/admin/skill-gaps/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    fetchSuggestions();
  };

  const handleScaffold = async (id: string) => {
    setSelectedId(id);
    const res = await fetch(`/api/admin/skill-gaps/${id}`, { method: "POST" });
    const data = await res.json();
    setScaffold(data);
  };

  if (loading) return <div className="p-8 text-white/50">Cargando sugerencias...</div>;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-2">
            <Sparkles className="w-8 h-8 text-purple-400" />
            Skill Gap Detection
          </h1>
          <p className="text-white/60">
            Detección proactiva de capacidades faltantes (Uroboros V2).
          </p>
        </div>
        <div className="text-right text-xs text-white/40 font-mono">
          PHASE 20 · SYSTEM_SELF_IMPROVEMENT
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Lista de Sugerencias */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-white/40 uppercase tracking-wider flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Gaps Identificados ({suggestions.length})
          </h2>
          {suggestions.filter(s => s.status === "pending").map((s) => (
            <div 
              key={s.id} 
              className={`p-5 rounded-xl border transition-all cursor-pointer ${
                selectedId === s.id ? "bg-purple-500/10 border-purple-500/50" : "bg-white/5 border-white/10 hover:border-white/20"
              }`}
              onClick={() => setSelectedId(s.id)}
            >
              <div className="flex justify-between items-start mb-3">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${
                  s.source === "agent_self_reported" ? "bg-blue-500/20 text-blue-400" :
                  s.source === "error_pattern" ? "bg-red-500/20 text-red-400" : "bg-purple-500/20 text-purple-400"
                }`}>
                  {s.source.replace(/_/g, " ")}
                </span>
                <span className="text-xs text-white/40 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(s.createdAt).toLocaleDateString()}
                </span>
              </div>

              <h3 className="text-lg font-mono text-white mb-2">{s.suggestedName}</h3>
              <p className="text-sm text-white/70 mb-4">{s.description}</p>
              
              <div className="bg-black/40 p-3 rounded-lg mb-4 italic text-xs text-white/50 border-l-2 border-white/20">
                "{s.userRequestExcerpt}"
              </div>

              <div className="flex items-center justify-between">
                <div className="text-xs text-white/40">
                  Apariciones: <span className="text-white font-bold">{s.occurrences}</span>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleAction(s.id, "rejected"); }}
                    className="p-2 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-400 transition-colors"
                    title="Rechazar"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleScaffold(s.id); }}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-medium transition-colors text-sm"
                  >
                    <Code2 className="w-4 h-4" />
                    Approve & Scaffold
                  </button>
                </div>
              </div>
            </div>
          ))}
          {suggestions.filter(s => s.status === "pending").length === 0 && (
            <div className="p-8 text-center bg-white/5 rounded-xl border border-dashed border-white/10 text-white/30">
              No hay gaps pendientes de revisión. ¡Buen trabajo!
            </div>
          )}
        </div>

        {/* Panel de Scaffolding */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-white/40 uppercase tracking-wider flex items-center gap-2">
            <Code2 className="w-4 h-4" />
            Skill Scaffolder Result
          </h2>
          {scaffold ? (
            <div className="bg-zinc-900 rounded-xl border border-white/10 overflow-hidden flex flex-col h-[700px]">
              <div className="p-4 bg-white/5 border-b border-white/10 flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-red-500/50" />
                  <span className="w-3 h-3 rounded-full bg-yellow-500/50" />
                  <span className="w-3 h-3 rounded-full bg-green-500/50" />
                  <span className="ml-2 text-xs font-mono text-white/50">{scaffold.filename}</span>
                </div>
                <button 
                  onClick={() => navigator.clipboard.writeText(scaffold.content)}
                  className="text-[10px] uppercase font-bold text-white/40 hover:text-white transition-colors"
                >
                  Copy Code
                </button>
              </div>
              <div className="flex-1 overflow-auto p-6 font-mono text-xs leading-relaxed text-blue-300">
                <pre className="whitespace-pre-wrap">{scaffold.content}</pre>
                <div className="mt-8 pt-8 border-t border-white/10">
                  <div className="text-white/40 mb-4 uppercase text-[10px] font-bold">Registration Path</div>
                  <pre className="text-purple-300 bg-purple-500/5 p-4 rounded-lg">{scaffold.registryPatch}</pre>
                </div>
              </div>
              <div className="p-4 bg-white/5 border-t border-white/10">
                <button 
                  onClick={() => handleAction(selectedId!, "implemented")}
                  className="w-full py-3 bg-green-600 hover:bg-green-500 text-white rounded-lg font-bold transition-all flex items-center justify-center gap-2"
                >
                  <Check className="w-5 h-5" />
                  Marcar como Implementada
                </button>
              </div>
            </div>
          ) : (
            <div className="h-[700px] rounded-xl border border-dashed border-white/10 flex flex-center items-center justify-center text-white/20 text-center p-12">
              Selecciona una sugerencia y haz clic en "Scaffold" para generar el código base de la nueva skill.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

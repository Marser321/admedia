"use client";

import { useEffect, useState } from "react";
import { 
  RefreshCcw, 
  Check, 
  X,
  Search,
  FlaskConical,
  Settings2,
  Clock,
  ListTodo
} from "lucide-react";

interface LearningProposal {
  id: string;
  type: string;
  targetFile: string;
  diff: string;
  rationale: string;
  evidenceJson: string;
  status: "pending" | "approved" | "rejected" | "edited_and_applied";
  generatedAt: string;
}

export default function LearningPipelinePage() {
  const [proposals, setProposals] = useState<LearningProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProposal, setSelectedProposal] = useState<LearningProposal | null>(null);
  const [editedDiff, setEditedDiff] = useState("");

  useEffect(() => {
    fetchProposals();
  }, []);

  const fetchProposals = async () => {
    try {
      const res = await fetch("/api/admin/learning-proposals");
      const data = await res.json();
      setProposals(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (id: string) => {
    const res = await fetch(`/api/admin/learning-proposals/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ diff: editedDiff || selectedProposal?.diff, confirmed: true })
    });
    const data = await res.json();
    if (data.success) {
      fetchProposals();
      setSelectedProposal(null);
    } else {
      alert("Error: " + data.error);
    }
  };

  const handleReject = async (id: string) => {
    await fetch(`/api/admin/learning-proposals/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "rejected" })
    });
    fetchProposals();
    setSelectedProposal(null);
  };

  if (loading) return <div className="p-8 text-white/50">Cargando pipeline de aprendizaje...</div>;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-2">
            <FlaskConical className="w-8 h-8 text-indigo-400" />
            Continuous Learning Pipeline
          </h1>
          <p className="text-white/60">
            Análisis de telemetría y optimización proactiva del razonamiento (Uroboros V2).
          </p>
        </div>
        <div className="text-right text-xs text-white/40 font-mono">
          PHASE 21 · CONTINUOUS_IMPROVEMENT
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Lista de Propuestas */}
        <div className="lg:col-span-1 space-y-4">
          <h2 className="text-sm font-semibold text-white/40 uppercase tracking-wider flex items-center gap-2">
            <ListTodo className="w-4 h-4" />
            Propuestas ({proposals.filter(p => p.status === "pending").length})
          </h2>
          <div className="space-y-3">
            {proposals.filter(p => p.status === "pending").map((p) => (
              <div 
                key={p.id} 
                onClick={() => {
                  setSelectedProposal(p);
                  setEditedDiff(p.diff);
                }}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  selectedProposal?.id === p.id 
                    ? "bg-indigo-500/10 border-indigo-500/50 ring-1 ring-indigo-500/20" 
                    : "bg-white/5 border-white/10 hover:border-white/20"
                }`}
              >
                <div className="flex justify-between items-start mb-2">
                  <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-400 text-[10px] font-bold uppercase tracking-wider">
                    {p.type.replace("_", " ")}
                  </span>
                  <span className="text-[10px] text-white/30 font-mono">
                    {new Date(p.generatedAt).toLocaleDateString()}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white mb-1">{p.targetFile}</h3>
                <p className="text-xs text-white/50 line-clamp-2">{p.rationale}</p>
              </div>
            ))}
            {proposals.filter(p => p.status === "pending").length === 0 && (
              <div className="p-8 text-center bg-white/5 rounded-xl border border-dashed border-white/10 text-white/20">
                No hay propuestas pendientes.
              </div>
            )}
          </div>
        </div>

        {/* Detalle de la Propuesta */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-sm font-semibold text-white/40 uppercase tracking-wider flex items-center gap-2">
            <Search className="w-4 h-4" />
            Análisis de Mejora
          </h2>
          {selectedProposal ? (
            <div className="bg-zinc-900 rounded-xl border border-white/10 flex flex-col h-[700px] shadow-2xl">
              <div className="p-6 border-b border-white/10 space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="text-xs text-indigo-400 font-mono mb-1">Target: {selectedProposal.targetFile}</div>
                    <h3 className="text-xl font-bold text-white">Justificación de la Mejora</h3>
                  </div>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => handleReject(selectedProposal.id)}
                      className="p-2 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/40 hover:text-rose-400 transition-colors"
                      title="Rechazar"
                    >
                      <X className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => handleApply(selectedProposal.id)}
                      className="flex items-center gap-2 px-6 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition-all shadow-lg shadow-indigo-500/20"
                    >
                      <Check className="w-5 h-5" />
                      Approve & Apply
                    </button>
                  </div>
                </div>
                <p className="text-sm text-white/70 leading-relaxed bg-white/5 p-4 rounded-lg border border-white/5">
                  {selectedProposal.rationale}
                </p>
                <div className="flex items-center gap-4 text-[10px] text-white/40 font-mono">
                  <div className="flex items-center gap-1 uppercase">
                    <Clock className="w-3 h-3" />
                    Generada: {new Date(selectedProposal.generatedAt).toLocaleString()}
                  </div>
                  <div className="flex items-center gap-1 uppercase">
                    <Settings2 className="w-3 h-3" />
                    Evidence: Attached
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-hidden flex flex-col">
                <div className="bg-black/40 px-6 py-2 border-b border-white/5 flex justify-between items-center">
                  <span className="text-[10px] font-mono text-white/30 tracking-widest uppercase">Proposed Diff (Unified)</span>
                </div>
                <textarea 
                  className="flex-1 bg-black/20 p-6 font-mono text-xs text-blue-300 resize-none focus:outline-none custom-scrollbar leading-relaxed"
                  value={editedDiff}
                  onChange={(e) => setEditedDiff(e.target.value)}
                />
              </div>
            </div>
          ) : (
            <div className="h-[700px] rounded-xl border border-dashed border-white/10 flex flex-col items-center justify-center text-white/20 text-center p-12 bg-white/[0.02]">
              <RefreshCcw className="w-12 h-12 mb-4 animate-spin-slow opacity-20" />
              <p>Selecciona una propuesta para analizar el diff sugerido por la IA.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

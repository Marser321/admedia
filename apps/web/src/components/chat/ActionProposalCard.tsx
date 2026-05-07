"use client";

import React, { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, Play, XCircle } from "lucide-react";
// Aquí asumo que usas clsx o tailwind-merge (muy común con shadcn). Si no, usa literales.

interface BlueprintStep {
  type: string;
  name: string;
  description: string;
  dependencies?: string[];
}

interface ActionProposalProps {
  title: string;
  summary: string;
  steps: BlueprintStep[];
  onApprove: () => void;
  onReject: () => void;
}

export function ActionProposalCard({ title, summary, steps, onApprove, onReject }: ActionProposalProps) {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");

  const handleApprove = () => {
    setStatus("approved");
    onApprove();
  };

  const handleReject = () => {
    setStatus("rejected");
    onReject();
  };

  return (
    <div className="my-8 rounded-[2.5rem] border border-slate-200 bg-white overflow-hidden shadow-xl max-w-full animate-in slide-in-from-bottom-10 duration-700">
      {/* Header */}
      <div className="bg-gradient-to-br from-indigo-600 to-violet-700 p-8 flex justify-between items-start text-white relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl" />
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-100 bg-white/10 backdrop-blur-md px-3 py-1 rounded-full border border-white/20">
              Propuesta Arquitectónica
            </span>
            {status === "approved" && (
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-green-100 bg-green-500/20 backdrop-blur-md px-3 py-1 rounded-full border border-green-500/20 flex items-center gap-1.5 animate-in zoom-in">
                <CheckCircle2 className="w-3 h-3" /> Aprobado
              </span>
            )}
            {status === "rejected" && (
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-red-100 bg-red-500/20 backdrop-blur-md px-3 py-1 rounded-full border border-red-500/20 flex items-center gap-1.5 animate-in zoom-in">
                <XCircle className="w-3 h-3" /> Rechazado
              </span>
            )}
          </div>
          <h3 className="font-black text-2xl tracking-tight leading-none mb-3">{title}</h3>
          <p className="text-indigo-100/80 text-sm font-medium leading-relaxed max-w-lg">{summary}</p>
        </div>
      </div>

      {/* Body - Steps */}
      <div className="p-2">
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full px-6 py-4 flex items-center justify-between text-xs text-slate-500 hover:bg-slate-50 transition-gpu rounded-2xl group"
        >
          <span className="font-black uppercase tracking-widest group-hover:text-indigo-600 transition-colors">
             Plan de Ejecución ({steps?.length || 0} pasos)
          </span>
          <div className="p-1 bg-slate-100 rounded-lg group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-gpu">
             {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </div>
        </button>

        {expanded && (
          <div className="px-6 pb-6 pt-2 animate-in slide-in-from-top-4 duration-500">
            <div className="space-y-4 relative">
              <div className="absolute left-[11px] top-4 bottom-4 w-0.5 bg-slate-100" />
              {steps?.map((step, idx) => (
                <div key={idx} className="flex gap-5 relative z-10">
                  <div className="flex flex-col items-center mt-1">
                    <div className="w-6 h-6 rounded-full bg-white border-2 border-indigo-600 text-indigo-600 flex items-center justify-center text-[10px] font-black shadow-md shadow-indigo-200">
                      {idx + 1}
                    </div>
                  </div>
                  <div className="flex-1 pb-2">
                    <div className="flex items-center gap-3 mb-1">
                      <span className="font-black text-slate-900 text-sm tracking-tight">{step.name}</span>
                      <span className="bg-slate-100 text-slate-500 border-none font-black text-[9px] px-2 py-0.5 rounded-md uppercase tracking-wider">
                        {step.type}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed font-medium">{step.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer / Actions */}
      {status === "pending" && (
        <div className="p-6 bg-slate-50/50 border-t border-slate-100 flex gap-4 justify-end">
          <button
            onClick={handleReject}
            className="px-6 py-3 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors"
          >
            Rechazar
          </button>
          <button
            onClick={handleApprove}
            className="px-8 py-3 text-xs font-black uppercase tracking-widest text-white bg-indigo-600 hover:bg-indigo-700 rounded-2xl transition-gpu flex items-center gap-2 shadow-xl shadow-indigo-200 active:scale-95"
          >
            <Play className="w-4 h-4 fill-current" /> Aprobar y Ejecutar
          </button>
        </div>
      )}
    </div>
  );
}

"use client";

import { CheckCircle2, AlertCircle, HelpCircle, ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface DiffItem {
  type: string;
  name: string;
  status: "missing" | "extra" | "mismatch" | "identical";
  details?: string;
}

interface DiffViewerProps {
  diffs: DiffItem[];
  snapshotName: string;
}

export function DiffViewer({ diffs, snapshotName }: DiffViewerProps) {
  const categories = ["custom_field", "tag", "pipeline", "workflow", "form", "knowledge_base"];
  
  const getStatusIcon = (status: string) => {
    switch (status) {
      case "identical": return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case "missing": return <AlertCircle className="w-4 h-4 text-amber-500" />;
      case "mismatch": return <HelpCircle className="w-4 h-4 text-indigo-500" />;
      default: return null;
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "identical": return "Configurado correctamente";
      case "missing": return "Faltante en GHL";
      case "mismatch": return "Discrepancia detectada";
      default: return status;
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-black text-slate-950 tracking-tight">Reporte de Diferencias</h3>
          <p className="text-sm text-slate-500 font-medium">Comparativa de "{snapshotName}" vs Sub-cuenta Actual</p>
        </div>
        <div className="flex gap-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Ok</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-amber-500" />
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Pendiente</span>
          </div>
        </div>
      </div>

      <div className="grid gap-6">
        {categories.map(cat => {
          const items = diffs.filter(d => d.type === cat);
          if (items.length === 0) return null;

          return (
            <div key={cat} className="bg-white rounded-[32px] border border-slate-200/60 overflow-hidden shadow-sm">
              <div className="px-6 py-4 bg-slate-50/50 border-b border-slate-100 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{cat.replace("_", " ")}s</span>
                <Badge variant="secondary" className="bg-white text-slate-500 font-black text-[9px] px-2 py-0.5 rounded-lg border-slate-200">
                  {items.length} items
                </Badge>
              </div>
              <div className="divide-y divide-slate-100">
                {items.map((item, idx) => (
                  <div key={idx} className="p-6 flex items-center justify-between hover:bg-slate-50/30 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center",
                        item.status === 'identical' ? "bg-emerald-50" : "bg-amber-50"
                      )}>
                        {getStatusIcon(item.status)}
                      </div>
                      <div>
                        <p className="text-sm font-black text-slate-900">{item.name}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{getStatusLabel(item.status)}</p>
                      </div>
                    </div>
                    {item.details && (
                      <div className="text-[11px] font-medium text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100 flex items-center gap-2">
                        <ArrowRight className="w-3 h-3" />
                        {item.details}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

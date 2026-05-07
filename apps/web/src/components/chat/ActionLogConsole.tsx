"use client";

import { useState } from "react";
import { Terminal, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type ActionLog = {
  id: string;
  timestamp: string;
  type: "API_CALL" | "TOOL_EXEC" | "LLM_THOUGHT" | "SYSTEM";
  status: "success" | "error" | "pending";
  method?: string;
  endpoint?: string;
  params?: Record<string, unknown> | unknown;
  result?: Record<string, unknown> | unknown;
  duration?: number;
};

interface ActionLogConsoleProps {
  logs: ActionLog[];
  className?: string;
}

export function ActionLogConsole({ logs, className }: ActionLogConsoleProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);

  return (
    <div className={cn("flex flex-col bg-slate-950 rounded-xl overflow-hidden border border-slate-800 shadow-2xl", className)}>
      {/* Header */}
      <div 
        className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800 cursor-pointer select-none"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-amber-500" />
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Action Logs</span>
          <div className="flex items-center gap-1.5 ml-2">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[9px] text-green-500 font-mono">Live</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[9px] font-mono text-slate-500">{logs.length} events</span>
          {isExpanded ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
        </div>
      </div>

      {/* Content */}
      {isExpanded && (
        <div className="flex-1 flex flex-col min-h-[200px] max-h-[400px]">
          <div className="flex-1 overflow-y-auto p-2 font-mono text-[11px] space-y-1 custom-scrollbar">
            {logs.length === 0 && (
              <div className="flex items-center justify-center h-full text-slate-600 italic">
                Esperando eventos del sistema...
              </div>
            )}
            {logs.map((log) => (
              <div 
                key={log.id}
                className={cn(
                  "group rounded px-2 py-1.5 transition-colors cursor-pointer",
                  selectedLogId === log.id ? "bg-slate-800/50" : "hover:bg-slate-900"
                )}
                onClick={() => setSelectedLogId(selectedLogId === log.id ? null : log.id)}
              >
                <div className="flex items-center gap-3">
                  <span className="text-slate-600 shrink-0 w-16">{log.timestamp}</span>
                  
                  <div className={cn(
                    "w-1.5 h-1.5 rounded-full shrink-0",
                    log.status === "success" ? "bg-green-500" : log.status === "error" ? "bg-red-500" : "bg-amber-500"
                  )} />

                  <span className={cn(
                    "shrink-0 px-1.5 py-0.5 rounded-[2px] text-[9px] font-bold uppercase",
                    log.type === "API_CALL" ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                    log.type === "TOOL_EXEC" ? "bg-purple-500/10 text-purple-400 border border-purple-500/20" :
                    "bg-slate-700/30 text-slate-400"
                  )}>
                    {log.type}
                  </span>

                  <span className="text-slate-300 truncate flex-1">
                    {log.method && <span className="text-blue-400 mr-2 font-bold">{log.method}</span>}
                    {log.endpoint || "Internal task execution"}
                  </span>

                  {log.duration && <span className="text-slate-600 text-[9px]">{log.duration}ms</span>}
                </div>

                {/* Log Details (Expanded) */}
                {selectedLogId === log.id && (
                  <div className="mt-2 ml-20 p-3 bg-slate-950/50 rounded border border-slate-800 space-y-2 overflow-hidden animate-in slide-in-from-top-1 duration-200">
                    {!!log.params && (
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-bold mb-1">Parameters</p>
                        <pre className="text-slate-400 whitespace-pre-wrap break-all">
                          {JSON.stringify(log.params, null, 2)}
                        </pre>
                      </div>
                    )}
                    {!!log.result && (
                      <div>
                        <p className="text-[9px] text-slate-500 uppercase font-bold mb-1">Result</p>
                        <pre className={cn(
                          "whitespace-pre-wrap break-all",
                          log.status === "error" ? "text-red-400" : "text-green-400"
                        )}>
                          {JSON.stringify(log.result, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

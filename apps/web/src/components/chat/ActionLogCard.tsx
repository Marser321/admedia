"use client";

import React, { useState } from "react";
import { Terminal, ChevronDown, ChevronUp, Check, Globe, Code2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ActionLogProps {
  content: string;
}

export function ActionLogCard({ content }: ActionLogProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  // Try to parse the content if it's JSON
  let isJson = false;
  let displayContent = content;
  let endpoint = "GHL API ACTION";
  
  try {
    const parsed = JSON.parse(content);
    isJson = true;
    displayContent = JSON.stringify(parsed, null, 2);
    // Heuristic for endpoint name
    if (parsed.function) endpoint = parsed.function.toUpperCase();
    else if (parsed.tool) endpoint = parsed.tool.toUpperCase();
  } catch (e) {
    // Not JSON, keep as is
  }

  return (
    <div className="my-3 rounded-xl border border-slate-800 bg-slate-950 overflow-hidden shadow-2xl">
      <div 
        className="flex items-center justify-between p-3 cursor-pointer hover:bg-slate-900 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
          <div className="p-1.5 bg-green-500/10 rounded-md">
            <Terminal className="w-4 h-4 text-green-500" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-green-500 uppercase tracking-widest leading-none">
                {endpoint}
              </span>
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            </div>
            <span className="text-[10px] text-slate-500 font-mono mt-1">Executing GHL Skill Runtime...</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-900 rounded text-[10px] text-slate-400 font-bold border border-slate-800">
            <Globe className="w-3 h-3" />
            LIVE
          </div>
          {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
        </div>
      </div>

      {isExpanded && (
        <div className="border-t border-slate-800 bg-slate-950 p-4">
          <div className="flex items-center gap-2 mb-3 pb-2 border-b border-slate-800/50">
            <Code2 className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Payload & Parameters</span>
          </div>
          <pre className="text-xs font-mono text-green-400/90 leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-60 custom-scrollbar">
            {displayContent}
          </pre>
          <div className="mt-4 flex items-center justify-between border-t border-slate-800/50 pt-3">
            <div className="flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-green-500" />
              <span className="text-[10px] text-slate-400 font-medium">Status: 200 OK</span>
            </div>
            <span className="text-[10px] text-slate-500 font-mono">Timestamp: {new Date().toLocaleTimeString()}</span>
          </div>
        </div>
      )}
    </div>
  );
}

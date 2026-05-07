"use client";

import { Lightbulb, Info, Sparkles, BookOpen } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface TutorInsightCardProps {
  concept: string;
  explanation: string;
  strategicValue: string;
}

export function TutorInsightCard({ concept, explanation, strategicValue }: TutorInsightCardProps) {
  return (
    <Card className="my-6 border-none bg-gradient-to-br from-amber-50/80 to-orange-50/50 backdrop-blur-md shadow-xl shadow-amber-500/10 rounded-3xl overflow-hidden animate-in fade-in zoom-in duration-500 border border-white/40">
      <CardHeader className="p-5 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500 text-white rounded-2xl shadow-lg shadow-amber-500/30">
              <Lightbulb className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-xs font-black text-amber-900 uppercase tracking-[0.2em]">
                Marketing Insight
              </CardTitle>
              <p className="text-[10px] text-amber-700/60 font-bold uppercase tracking-widest">Gravity Mentor</p>
            </div>
          </div>
          <Badge className="bg-amber-950/5 text-amber-900 border-amber-900/10 font-black text-[9px] px-2.5 py-0.5 rounded-full backdrop-blur-sm">
            STRATEGIC ADVICE
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-6 pt-2 space-y-5">
        <div className="space-y-2">
          <h4 className="text-lg font-black text-amber-950 leading-tight">
            {concept}
          </h4>
          <p className="text-sm text-amber-900/80 leading-relaxed font-medium">
            {explanation}
          </p>
        </div>
        
        <div className="p-4 bg-white/40 backdrop-blur-sm rounded-2xl border border-white/60 shadow-sm flex gap-4 items-start">
           <div className="shrink-0 p-1.5 bg-amber-100 rounded-xl">
              <Sparkles className="w-4 h-4 text-amber-600" />
           </div>
           <div className="space-y-1">
              <p className="text-[10px] font-black text-amber-700/60 uppercase tracking-widest">Valor Estratégico</p>
              <p className="text-[13px] text-amber-950 font-bold leading-snug">
                {strategicValue}
              </p>
           </div>
        </div>
      </CardContent>
    </Card>
  );
}

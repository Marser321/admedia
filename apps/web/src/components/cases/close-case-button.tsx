"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BookOpen, Loader2, CheckCircle } from "lucide-react";

export function CloseCaseButton({ conversationId }: { conversationId: string }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "skipped">("idle");

  const handleClose = async () => {
    setState("loading");
    try {
      const res = await fetch("/api/lessons/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId }),
      });
      const data = await res.json();
      if (data.skipped) {
        setState("skipped");
      } else {
        setState("done");
      }
    } catch {
      setState("idle");
    }
  };

  if (state === "done") {
    return (
      <span className="text-xs text-green-600 flex items-center gap-1">
        <CheckCircle className="w-3 h-3" /> Lección extraída
      </span>
    );
  }

  if (state === "skipped") {
    return (
      <span className="text-xs text-slate-400">
        Sin lecciones extraíbles
      </span>
    );
  }

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={(e) => { e.preventDefault(); handleClose(); }}
      disabled={state === "loading"}
      className="text-xs"
    >
      {state === "loading" ? (
        <Loader2 className="w-3 h-3 animate-spin mr-1" />
      ) : (
        <BookOpen className="w-3 h-3 mr-1" />
      )}
      Cerrar Caso
    </Button>
  );
}

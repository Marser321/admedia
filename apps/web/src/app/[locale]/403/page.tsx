"use client";

import { ShieldX, ArrowLeft, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

export default function ForbiddenPage() {
  const router = useRouter();

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 rounded-3xl bg-red-50 flex items-center justify-center mx-auto mb-6 border border-red-100">
          <ShieldX className="w-10 h-10 text-red-500" />
        </div>
        <h1 className="text-4xl font-bold text-slate-900 mb-3">403</h1>
        <h2 className="text-xl font-bold text-slate-700 mb-4">Acceso Restringido</h2>
        <p className="text-slate-500 mb-8 leading-relaxed">
          No tenés permisos para acceder a esta sección. 
          Esta área está reservada para administradores internos de AD Media Solution.
        </p>
        <div className="flex gap-3 justify-center">
          <Button variant="outline" onClick={() => router.back()} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            Volver
          </Button>
          <Button onClick={() => router.push("/")} className="bg-indigo-600 hover:bg-indigo-700 gap-2">
            <Lock className="w-4 h-4" />
            Ir al Inicio
          </Button>
        </div>
      </div>
    </main>
  );
}

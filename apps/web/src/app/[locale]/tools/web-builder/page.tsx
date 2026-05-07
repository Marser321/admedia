import { SplitPanel } from "@/components/web-builder/SplitPanel";
import { Bot } from "lucide-react";

export const metadata = {
  title: "GHL Prompt Engineer | Inteligencia CRM",
  description: "Asistente experto para generar Mega-Prompts para creación de sitios web en GoHighLevel.",
};

export default function WebBuilderPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="mb-6 px-6 pt-6">
        <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
          <Bot className="w-8 h-8 text-indigo-600" />
          Prompt Engineer Web
        </h1>
        <p className="text-slate-500 mt-2 max-w-3xl">
          Especialista en estructurar prompts para el Website Builder de GoHighLevel. 
          Conversa con el agente a la izquierda para definir tu nicho y oferta; él irá construyendo a la derecha el Mega-Prompt perfecto que luego podrás copiar y pegar en GHL.
        </p>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-6">
        <SplitPanel />
      </main>
    </div>
  );
}

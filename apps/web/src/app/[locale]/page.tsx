import { ChatInterface } from "@/components/chat/chat-interface";

export default function Home() {
  return (
    <div className="flex-1 flex flex-col overflow-hidden p-4 md:p-8">
      <header className="mb-4 shrink-0">
        <h1 className="text-2xl font-bold text-slate-900">
          Mentor GHL
        </h1>
        <p className="text-slate-500 text-sm">
          Asistente estratégico con acceso completo a tu cuenta de GoHighLevel — 88 herramientas activas.
        </p>
      </header>
      
      <div className="flex-1 min-h-0 overflow-hidden">
        <ChatInterface />
      </div>
    </div>
  );
}

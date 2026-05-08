"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Send, User, Bot, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { ActionProposalCard } from "./ActionProposalCard";
import { ActionLogCard } from "./ActionLogCard";
import { TutorialCard } from "./TutorialCard";
import { TutorInsightCard } from "./TutorInsightCard";
import { useAppState } from "@/context/AppStateContext";
import { ActionLogConsole, ActionLog } from "./ActionLogConsole";
import { toast } from "sonner";

/**
 * Detecta si una respuesta del agente representa un error operativo.
 * Si match → dispara toast.error visible.
 * El mensaje original sigue en el historial para auditoría.
 */
function detectAndToastError(reply: string): void {
  if (!reply) return;
  const trimmed = reply.trim();
  const errorPatterns = [
    /^❌/,
    /^⚠️/,
    /^🚫/,
    /^(error|fallo|ghl error|gemini error|skill error)/i,
    /\bstatus:\s*5\d\d\b/i,
    /\bGHL 4\d\d\b/i,
    /\b(401|403|404|429|500|502|503|504)\b\s*[—:-]/,
  ];
  if (errorPatterns.some((rx) => rx.test(trimmed))) {
    const summary = trimmed.length > 140 ? trimmed.slice(0, 140) + "…" : trimmed;
    toast.error(summary, {
      description: "Mensaje completo en el chat. Revisá Action Logs si querés más contexto.",
      duration: 8000,
    });
  }
}

type Message = {
  role: "user" | "assistant";
  content: string;
};

const quickActions = [
  { label: "📊 Pipelines activos", prompt: "Lista todos los pipelines de esta cuenta con sus etapas" },
  { label: "👥 Buscar contactos", prompt: "Busca los últimos 10 contactos de esta cuenta" },
  { label: "⚙️ Custom fields", prompt: "Lista todos los custom fields configurados en esta locación" },
  { label: "🔄 Workflows", prompt: "¿Qué workflows o automatizaciones están activos?" },
  { label: "📅 Calendarios", prompt: "Muestra los calendarios configurados" },
  { label: "🏢 Info de locación", prompt: "Dame los detalles de configuración de esta sub-cuenta (nombre, dirección, zona horaria)" },
  { label: "🏷️ Tags globales", prompt: "Lista todos los tags globales de la cuenta" },
  { label: "📝 Formularios", prompt: "¿Qué formularios de captación tenemos?" },
];

export function ChatInterface() {
  const { viewMode, marketingLevel } = useAppState();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [actionLogs, setActionLogs] = useState<ActionLog[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages]);

  // Fetch action logs when in dev mode
  useEffect(() => {
    if (viewMode !== "dev") return;
    const fetchLogs = async () => {
      try {
        const res = await fetch("/api/action-logs?limit=30");
        const data = await res.json();
        const formatted = (data.logs || []).map((l: Record<string, unknown>) => ({
          id: l.id,
          timestamp: l.createdAt ? new Date(l.createdAt as string).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" }) : "",
          type: l.type,
          status: l.status,
          method: l.method,
          endpoint: l.endpoint,
          params: l.params,
          result: l.result,
          duration: l.duration,
        }));
        setActionLogs(formatted);
      } catch { /* silently fail in dev */ }
    };
    fetchLogs();
    const interval = setInterval(fetchLogs, 8000); // Reduced from 5s to 8s
    return () => clearInterval(interval);
  }, [viewMode]);

  const sendMessage = async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMessage: Message = { role: "user", content };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, conversationId }),
      });

      if (!response.ok) throw new Error("Error en la respuesta del servidor");

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No se pudo iniciar el stream de respuesta");

      const decoder = new TextDecoder();
      
      // Añadir mensaje vacío para el asistente
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);
      
      let accumulatedContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunkText = decoder.decode(value);
        const lines = chunkText.split("\n\n");
        
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const dataStr = line.slice(6).trim();
            if (!dataStr) continue;
            try {
              const data = JSON.parse(dataStr);
              if (data.chunk) {
                accumulatedContent += data.chunk;
                setMessages((prev) => {
                  const newMessages = [...prev];
                  const last = newMessages[newMessages.length - 1];
                  if (last.role === "assistant") {
                    last.content = accumulatedContent;
                  }
                  return newMessages;
                });
              }
              if (data.done && data.conversationId) {
                setConversationId(data.conversationId);
              }
              if (data.error) {
                throw new Error(data.error);
              }
            } catch (e: unknown) {
              const message = e instanceof Error ? e.message : String(e);
              if (message.includes("Error")) throw e;
              // JSON parse error en chunks parciales es normal a veces con SSE crudo, ignorar
            }
          }
        }
      }

      // Stream completo: detectar si la respuesta accumulated indica un error de skill / GHL
      detectAndToastError(accumulatedContent);
    } catch (error: unknown) {
      const errMessage = error instanceof Error ? error.message : "No pude procesar tu solicitud.";
      toast.error("Error del agente", {
        description: errMessage.slice(0, 160),
        duration: 8000,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `⚠️ **Error del Sistema:** ${errMessage}\n\nHe registrado los detalles en los logs para auditoría.`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleQuickAction = (prompt: string) => {
    sendMessage(prompt);
  };

  const handleApproveProposal = async (proposalData: Record<string, unknown>) => {
    setMessages((prev) => [
      ...prev,
      { role: "user", content: "Aprobar y ejecutar la propuesta arquitectónica." },
    ]);
    setIsLoading(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: "APROBADO_EJECUTAR_BLUEPRINT", conversationId, proposal: proposalData }),
      });
      
      const reader = response.body?.getReader();
      if (!reader) throw new Error("Stream no disponible");
      const decoder = new TextDecoder();
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunkText = decoder.decode(value);
        const lines = chunkText.split("\n\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = JSON.parse(line.slice(6));
            if (data.chunk) {
              accumulated += data.chunk;
              setMessages((prev) => {
                const msgs = [...prev];
                msgs[msgs.length - 1].content = accumulated;
                return msgs;
              });
            }
          }
        }
      }
      detectAndToastError(accumulated);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      toast.error("Error ejecutando blueprint", { description: message.slice(0, 160) });
    } finally {
      setIsLoading(false);
    }
  };

  const renderMarkdown = (content: string) => {
    return (
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Tables
          table: ({ children }) => (
            <div className="overflow-x-auto my-3">
              <table className="w-full text-xs border-collapse">{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead className="bg-slate-100 border-b border-slate-200">{children}</thead>,
          th: ({ children }) => <th className="text-left p-2 font-bold text-slate-700 text-[11px] uppercase tracking-wider">{children}</th>,
          td: ({ children }) => <td className="p-2 border-t border-slate-100 text-slate-600">{children}</td>,
          // Lists
          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1 my-2">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1 my-2">{children}</ol>,
          li: ({ children }) => <li className="text-sm">{children}</li>,
          // Inline
          strong: ({ children }) => <strong className="font-bold text-slate-900">{children}</strong>,
          em: ({ children }) => <em className="italic text-slate-600">{children}</em>,
          code: ({ children, className }) => {
            const isBlock = className?.includes("language-");
            if (isBlock) {
              return <code className="block bg-slate-900 text-green-300 rounded-lg p-3 my-2 text-xs font-mono overflow-x-auto">{children}</code>;
            }
            return <code className="bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded text-xs font-mono">{children}</code>;
          },
          pre: ({ children }) => <pre className="my-2">{children}</pre>,
          // Headings
          h1: ({ children }) => <h1 className="text-lg font-bold text-slate-900 mt-4 mb-2">{children}</h1>,
          h2: ({ children }) => <h2 className="text-base font-bold text-slate-900 mt-3 mb-1.5">{children}</h2>,
          h3: ({ children }) => <h3 className="text-sm font-bold text-slate-800 mt-2 mb-1">{children}</h3>,
          // Paragraphs
          p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
          // Blockquotes
          blockquote: ({ children }) => (
            <blockquote className="border-l-3 border-indigo-300 pl-3 my-2 text-slate-600 italic">{children}</blockquote>
          ),
          // Horizontal rule
          hr: () => <hr className="my-3 border-slate-200" />,
        }}
      >
        {content}
      </ReactMarkdown>
    );
  };

  const renderMessageContent = (m: Message) => {
    if (m.role === "assistant") {
      const content = m.content;
      
      // Check for action-proposal
      const proposalMatch = content.match(/<action-proposal>([\s\S]*?)<\/action-proposal>/);
      if (proposalMatch) {
        try {
          const proposalData = JSON.parse(proposalMatch[1]);
          const beforeText = content.substring(0, proposalMatch.index).trim();
          const afterText = content.substring(proposalMatch.index! + proposalMatch[0].length).trim();
          
          return (
            <div className="flex flex-col gap-2 w-full">
              {beforeText && <div>{renderMarkdown(beforeText)}</div>}
              <ActionProposalCard
                title={proposalData.title}
                summary={proposalData.summary}
                steps={proposalData.steps}
                onApprove={() => handleApproveProposal(proposalData)}
                onReject={() => setMessages(prev => [...prev, { role: "user", content: "Propuesta rechazada." }])}
              />
              {afterText && <div>{renderMarkdown(afterText)}</div>}
            </div>
          );
        } catch (e) {
          console.error("Failed to parse proposal JSON", e);
        }
      }

      // Check for tutorial-guide
      const tutorialMatch = content.match(/<tutorial-guide>([\s\S]*?)<\/tutorial-guide>/);
      if (tutorialMatch) {
        try {
          const tutorialData = JSON.parse(tutorialMatch[1]);
          const beforeText = content.substring(0, tutorialMatch.index).trim();
          const afterText = content.substring(tutorialMatch.index! + tutorialMatch[0].length).trim();
          
          return (
            <div className="flex flex-col gap-2 w-full">
              {beforeText && <div>{renderMarkdown(beforeText)}</div>}
              <TutorialCard
                title={tutorialData.title}
                description={tutorialData.description}
                steps={tutorialData.steps}
                scenarioId={tutorialData.scenarioId}
              />
              {afterText && <div>{renderMarkdown(afterText)}</div>}
            </div>
          );
        } catch (e) {
          console.error("Failed to parse tutorial JSON", e);
        }
      }

      // Check for tutor-insight
      const insightMatch = content.match(/<tutor-insight>([\s\S]*?)<\/tutor-insight>/);
      if (insightMatch) {
        try {
          const insightData = JSON.parse(insightMatch[1]);
          const beforeText = content.substring(0, insightMatch.index).trim();
          const afterText = content.substring(insightMatch.index! + insightMatch[0].length).trim();
          
          return (
            <div className="flex flex-col gap-2 w-full">
              {beforeText && <div>{renderMarkdown(beforeText)}</div>}
              <TutorInsightCard
                concept={insightData.concept}
                explanation={insightData.explanation}
                strategicValue={insightData.strategicValue}
              />
              {afterText && <div>{renderMarkdown(afterText)}</div>}
            </div>
          );
        } catch (e) {
          console.error("Failed to parse insight JSON", e);
        }
      }

      // Check for action-log tags
      const logRegex = /<action-log>([\s\S]*?)<\/action-log>/g;
      let lastIndex = 0;
      let match;
      const elements: React.ReactNode[] = [];
      
      while ((match = logRegex.exec(content)) !== null) {
        if (match.index > lastIndex) {
          elements.push(<div key={`text-${lastIndex}`} className="mb-2">{renderMarkdown(content.substring(lastIndex, match.index))}</div>);
        }
        elements.push(
          <ActionLogCard key={`log-${match.index}`} content={match[1].trim()} />
        );
        lastIndex = match.index + match[0].length;
      }
      
      if (lastIndex < content.length) {
        elements.push(<div key={`text-${lastIndex}`}>{renderMarkdown(content.substring(lastIndex))}</div>);
      }
      
      if (elements.length > 0) {
        return <div className="flex flex-col">{elements}</div>;
      }

      // Default: render as markdown
      return renderMarkdown(content);
    }
    
    return m.content;
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full min-h-0">
      <Card className={cn(
        "flex flex-col shadow-lg border-none transition-gpu bg-white overflow-hidden min-h-0 rounded-[2.5rem] border border-slate-100",
        viewMode === "dev" ? "w-full lg:w-2/3" : "w-full"
      )}>
        <CardHeader className="border-b border-slate-100 bg-white shrink-0 py-6 px-8">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-3 h-3 rounded-full bg-green-500 shadow-[0_0_10px_rgba(34,_197,_94,_0.5)]" />
                <div className="absolute inset-0 w-3 h-3 rounded-full bg-green-500 animate-ping opacity-75" />
              </div>
              <span className="text-xl font-black text-slate-900 tracking-tight">Gravity <span className="text-indigo-600">Mentor</span></span>
            </div>
            <div className="flex items-center gap-3">
              {viewMode === "dev" && (
                <Badge variant="outline" className="text-[9px] bg-slate-950 text-white border-none px-3 py-1 rounded-full uppercase tracking-[0.2em] font-black shadow-lg shadow-slate-950/20">
                  Dev Mode
                </Badge>
              )}
              <div className="hidden sm:flex items-center gap-1 px-3 py-1 bg-indigo-50 rounded-full border border-indigo-100">
                <Sparkles className="w-3 h-3 text-indigo-500" />
                <span className="text-[10px] font-black text-indigo-600 uppercase tracking-wider">v2.5 Ouroboros</span>
              </div>
            </div>
          </CardTitle>
        </CardHeader>
        
        <CardContent className="flex-1 p-0 overflow-hidden min-h-0 relative">
          {/* Subtle Background pattern */}
          <div className="absolute inset-0 pointer-events-none opacity-[0.03] bg-[radial-gradient(#4f46e5_1px,transparent_1px)] [background-size:20px_20px]" />
          
          <ScrollArea className="h-full px-8 py-8 custom-scrollbar" ref={scrollRef}>
            <div className="space-y-8 pb-4">
              {messages.length === 0 && (
                <div className="text-center py-20 animate-in fade-in zoom-in duration-700">
                  <div className="inline-flex items-center justify-center w-24 h-24 rounded-[2.5rem] bg-gradient-to-br from-indigo-500 to-violet-600 mb-8 shadow-2xl shadow-indigo-200 rotate-3 hover:rotate-0 transition-transform duration-500">
                    <Sparkles className="w-10 h-10 text-white" />
                  </div>
                  <h2 className="font-black text-slate-950 text-4xl mb-4 tracking-tighter leading-none">
                    Potencia tu <br/><span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">Agencia GHL</span>
                  </h2>
                  <p className="text-base text-slate-500 max-w-sm mx-auto mb-10 font-medium leading-relaxed">
                    {marketingLevel === "beginner" 
                      ? "Soy tu Mentor Estratégico. No solo ejecuto tareas, te enseño a dominar GoHighLevel como un pro."
                      : marketingLevel === "intermediate"
                      ? "Listo para escalar. Optimizamos pipelines y automatizamos tu crecimiento con precisión quirúrgica."
                      : "Sistemas en línea. Ejecución de nivel arquitecto y orquestación masiva de locaciones activada."
                    }
                  </p>
                  
                  <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
                    <Badge variant="outline" className="bg-white text-slate-900 border-slate-200 shadow-sm font-black px-4 py-1.5 uppercase text-[10px] rounded-full tracking-widest">
                       Tutoría Activa
                    </Badge>
                    <Badge variant="outline" className="bg-indigo-600 text-white border-none shadow-lg shadow-indigo-200 font-black px-4 py-1.5 uppercase text-[10px] rounded-full tracking-widest">
                       Nivel {marketingLevel === "beginner" ? "Iniciación" : marketingLevel === "intermediate" ? "Escalado" : "Elite"}
                    </Badge>
                  </div>
                  
                  {/* Quick Actions Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-3xl mx-auto">
                    {quickActions.map((action) => (
                      <button
                        key={action.label}
                        onClick={() => handleQuickAction(action.prompt)}
                        className="group flex flex-col items-center justify-center p-4 rounded-3xl bg-white border border-slate-100 text-center hover:bg-indigo-600 hover:border-indigo-600 transition-gpu-200 shadow-sm hover:shadow-xl hover:shadow-indigo-200 active:scale-95"
                      >
                        <span className="text-xs font-black text-slate-900 group-hover:text-white transition-colors leading-tight">{action.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex gap-5 animate-in fade-in slide-in-from-bottom-5 duration-700",
                    m.role === "user" ? "flex-row-reverse" : "flex-row"
                  )}
                >
                  <div className="shrink-0 flex flex-col items-center">
                    <Avatar className={cn(
                      "w-12 h-12 shadow-xl border-4 border-white",
                      m.role === "user" ? "shadow-indigo-100" : "shadow-slate-100"
                    )}>
                      {m.role === "user" ? (
                        <AvatarFallback className="bg-indigo-600 text-white">
                          <User size={22} className="opacity-90" />
                        </AvatarFallback>
                      ) : (
                        <AvatarFallback className="bg-white text-slate-950 border border-slate-100">
                          <Bot size={22} />
                        </AvatarFallback>
                      )}
                    </Avatar>
                  </div>
                  
                  <div
                    className={cn(
                      "rounded-[2rem] p-6 text-[15px] break-words shadow-sm leading-relaxed relative",
                      m.role === "user"
                        ? "bg-indigo-600 text-white rounded-tr-none max-w-[80%] whitespace-pre-wrap font-medium"
                        : "bg-white text-slate-800 rounded-tl-none border border-slate-100 w-full max-w-full shadow-[0_10px_30px_rgba(0,0,0,0.02)]"
                    )}
                  >
                    {renderMessageContent(m)}
                  </div>
                </div>
              ))}
              
              {isLoading && (
                <div className="flex gap-5 animate-in fade-in duration-300">
                  <div className="shrink-0">
                    <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-100 flex items-center justify-center">
                      <Loader2 className="w-6 h-6 text-indigo-500 animate-spin opacity-50" />
                    </div>
                  </div>
                  <div className="bg-white rounded-[2rem] rounded-tl-none px-6 py-4 border border-slate-100 shadow-sm flex items-center gap-4">
                    <div className="flex gap-1.5">
                      <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.3s]" />
                      <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce [animation-delay:-0.15s]" />
                      <div className="w-2 h-2 bg-indigo-600 rounded-full animate-bounce" />
                    </div>
                    <span className="text-[11px] text-slate-500 font-black uppercase tracking-[0.2em] italic">Orquestando API...</span>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </CardContent>
 
        <CardFooter className="p-6 border-t border-slate-100 bg-white shrink-0">
          <form onSubmit={handleSubmit} className="flex w-full gap-4 relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-violet-600 rounded-[1.8rem] blur opacity-0 group-focus-within:opacity-20 transition-gpu"></div>
            <Input
              placeholder="Pregunta a Gravity sobre marketing o automatización..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
              className="flex-1 bg-white border-slate-200 rounded-2xl h-14 px-6 text-base shadow-sm focus-visible:ring-indigo-600 focus-visible:border-indigo-600 relative z-10"
            />
            <Button type="submit" disabled={isLoading || !input.trim()} className="rounded-2xl bg-indigo-600 hover:bg-indigo-700 h-14 w-14 p-0 shadow-xl shadow-indigo-200 relative z-10 active:scale-90 transition-transform">
              {isLoading ? <Loader2 className="w-6 h-6 animate-spin" /> : <Send size={24} />}
            </Button>
          </form>
        </CardFooter>
      </Card>

      {/* Side Console for Dev Mode */}
      {viewMode === "dev" && (
        <div className="hidden lg:flex w-1/3 flex-col gap-4 animate-in slide-in-from-right duration-700">
          <ActionLogConsole logs={actionLogs} className="h-full shadow-2xl" />
        </div>
      )}
    </div>
  );
}

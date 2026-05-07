"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Send, User, Bot, Loader2, Copy, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Message = {
  role: "user" | "assistant";
  content: string;
};

export function SplitPanel() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  
  // Extraemos el mega prompt si existe en los mensajes del asistente
  const [megaPrompt, setMegaPrompt] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = { role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/web-builder/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: input, conversationId }),
      });

      const data = await res.json();
      if (data.error) throw new Error(data.error);

      // Verificamos si el mensaje contiene el <mega-prompt>
      let finalContent = data.content || "";
      const promptMatch = finalContent.match(/<mega-prompt>([\s\S]*?)<\/mega-prompt>/);
      
      if (promptMatch) {
        setMegaPrompt(promptMatch[1].trim());
        // Removemos el bloque del chat para que no se vea doble
        finalContent = finalContent.replace(/<mega-prompt>[\s\S]*?<\/mega-prompt>/, "").trim();
      }

      setMessages((prev) => [...prev, { role: "assistant", content: finalContent }]);
      setConversationId(data.conversationId);
    } catch (error) {
      // Smart fallback for demo mode
      const msgCount = messages.length;
      let response = "";

      if (msgCount <= 1) {
        response = "¡Excelente! Vamos a construir el prompt perfecto para tu sitio. Primero cuéntame:\n\n1. **¿Cuál es el nicho/industria?** (ej: abogado migratorio, gimnasio, agencia inmobiliaria)\n2. **¿Cuál es la oferta principal?** ¿Qué servicio o producto se ofrece?\n3. **¿Quién es tu cliente ideal?** ¿A quién le hablas?";
      } else if (msgCount <= 3) {
        response = "Perfecto, ya tengo el contexto del negocio. Ahora necesito la parte visual:\n\n4. **¿Colores de la marca?** (si no tienes, te sugiero una paleta)\n5. **¿Tono de comunicación?** (profesional, cercano, urgente, luxury)\n6. **¿Cuántas secciones quieres?** (Hero, Servicios, Testimonios, CTA, FAQ, etc.)";
      } else {
        const demoPrompt = `Eres un diseñador web experto en GoHighLevel.

CONTEXTO DEL NEGOCIO:
- Nicho: [Basado en la conversación]
- Oferta principal: [Servicio descrito por el usuario]
- Cliente ideal: [Audiencia target]

INSTRUCCIONES DE DISEÑO:
1. Crear un sitio web de 1 página (landing page) con las siguientes secciones:
   - HERO: Titular con gancho emocional + CTA principal
   - SERVICIOS: 3-4 cards con iconos y descripciones cortas
   - TESTIMONIOS: 3 reviews reales con foto y nombre
   - FAQ: 5 preguntas frecuentes con acordeones
   - CTA FINAL: Formulario de contacto integrado

2. PALETA DE COLORES: Usar tonos profesionales con acento vibrante
3. TIPOGRAFÍA: Montserrat para títulos, Inter para cuerpo
4. MOBILE-FIRST: Diseño responsivo, optimizado para conversión móvil

REGLAS:
- NO usar lorem ipsum. Todo el copy debe ser específico para el nicho.
- Incluir números y estadísticas reales del sector.
- Cada sección debe tener un propósito de conversión.
- El CTA principal debe aparecer mínimo 3 veces en la página.`;

        setMegaPrompt(demoPrompt);
        response = "¡Listo! He generado tu **Mega-Prompt optimizado** en el panel derecho. 🎯\n\nPodés copiarlo con el botón y pegarlo directamente en el Website Builder de GoHighLevel.\n\n¿Querés que ajuste algo? Puedo modificar el tono, agregar secciones o cambiar la estructura.";
      }

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: response },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (megaPrompt) {
      navigator.clipboard.writeText(megaPrompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="flex h-[85vh] w-full gap-4">
      {/* Panel Izquierdo: Chat */}
      <Card className="w-1/2 flex flex-col shadow-lg border-t-4 border-t-indigo-500">
        <CardHeader className="border-b bg-indigo-50/50">
          <CardTitle className="flex items-center gap-2 text-indigo-900">
            <Bot className="w-5 h-5 text-indigo-500" />
            Entrevista: Prompt Engineer
          </CardTitle>
        </CardHeader>
        
        <CardContent className="flex-1 p-0 overflow-hidden">
          <ScrollArea className="h-full p-4" ref={scrollRef}>
            <div className="space-y-4">
              {messages.length === 0 && (
                <div className="text-center py-20 text-slate-500">
                  <p>Hola, soy tu Ingeniero de Prompts.</p>
                  <p className="text-sm">Cuéntame, ¿de qué trata la web que quieres construir en GoHighLevel?</p>
                </div>
              )}
              
              {messages.map((m, i) => {
                if (!m.content) return null; // Si el mensaje quedó vacío tras quitar el mega-prompt
                
                return (
                  <div key={i} className={cn("flex gap-3", m.role === "user" ? "flex-row-reverse" : "flex-row")}>
                    <Avatar className="w-8 h-8 flex-shrink-0">
                      {m.role === "user" ? (
                        <AvatarFallback className="bg-indigo-600 text-white"><User size={14} /></AvatarFallback>
                      ) : (
                        <AvatarFallback className="bg-slate-200 text-slate-700"><Bot size={14} /></AvatarFallback>
                      )}
                    </Avatar>
                    
                    <div className={cn(
                      "rounded-2xl p-4 text-sm whitespace-pre-wrap break-words max-w-[85%]",
                      m.role === "user" ? "bg-indigo-600 text-white rounded-tr-none" : "bg-slate-100 rounded-tl-none border border-slate-200 shadow-sm"
                    )}>
                      {m.content}
                    </div>
                  </div>
                );
              })}
              
              {isLoading && (
                <div className="flex gap-3">
                  <Avatar className="w-8 h-8"><AvatarFallback className="bg-slate-200 text-slate-700"><Bot size={14} /></AvatarFallback></Avatar>
                  <div className="bg-slate-100 rounded-2xl rounded-tl-none p-4 border border-slate-200 shadow-sm flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-slate-500" />
                    <span className="text-xs text-slate-500">Analizando...</span>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </CardContent>

        <CardFooter className="p-4 border-t bg-slate-50/50">
          <form onSubmit={handleSubmit} className="flex w-full gap-2">
            <Input placeholder="Responde aquí..." value={input} onChange={(e) => setInput(e.target.value)} disabled={isLoading} className="flex-1" />
            <Button type="submit" disabled={isLoading || !input.trim()} className="bg-indigo-600 hover:bg-indigo-700">
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send size={18} />}
            </Button>
          </form>
        </CardFooter>
      </Card>

      {/* Panel Derecho: El Mega Prompt */}
      <Card className="w-1/2 flex flex-col shadow-lg border-t-4 border-t-slate-800 bg-slate-900 text-slate-100">
        <CardHeader className="border-b border-slate-800 bg-slate-950 flex flex-row items-center justify-between py-3">
          <CardTitle className="text-slate-100 text-sm font-mono flex items-center gap-2">
            ~/mega-prompt.txt
          </CardTitle>
          <Button 
            variant="outline" 
            size="sm" 
            className="h-8 border-slate-700 hover:bg-slate-800 hover:text-white bg-slate-900 text-slate-300"
            disabled={!megaPrompt}
            onClick={handleCopy}
          >
            {copied ? <CheckCircle2 className="w-4 h-4 mr-2 text-green-400" /> : <Copy className="w-4 h-4 mr-2" />}
            {copied ? "Copiado!" : "Copiar Prompt"}
          </Button>
        </CardHeader>
        
        <CardContent className="flex-1 p-0 overflow-hidden relative">
          {!megaPrompt ? (
             <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 font-mono text-sm p-8 text-center">
                <div className="w-16 h-16 border-4 border-slate-800 border-t-slate-600 rounded-full animate-spin mb-4 opacity-20"></div>
                Esperando información...<br/>
                Responde las preguntas en el chat para generar el Mega-Prompt optimizado.
             </div>
          ) : (
            <ScrollArea className="h-full p-6">
              <pre className="font-mono text-sm text-green-400 whitespace-pre-wrap leading-relaxed">
                {megaPrompt}
              </pre>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { 
  Wand2, 
  Users, 
  GitBranch, 
  Calendar, 
  Zap, 
  Globe, 
  DollarSign, 
  GraduationCap, 
  Megaphone, 
  Building2, 
  MessageSquare, 
  ShieldCheck,
  FileText,
  Tag,
  Link2,
  Image,
  Search,
  ArrowRight,
  Sparkles,
  Bot
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * Categorías reales extraídas de las 88 skills registradas en el core.
 * Cada categoría agrupa las herramientas por dominio de GHL.
 */
const skillCategories = [
  {
    id: "contacts",
    name: "Contactos & Leads",
    description: "Buscar, crear, actualizar y eliminar contactos. Gestión de tags, notas e historial 360°.",
    icon: Users,
    tools: ["search_contacts", "get_contact", "create_contact", "update_contact", "delete_contact", "add_contact_tags", "remove_contact_tags", "add_contact_note", "get_contact_history", "update_contact_field"],
    testPrompt: "Busca los últimos 10 contactos de esta cuenta",
    status: "live",
  },
  {
    id: "pipelines",
    name: "Pipelines & Oportunidades",
    description: "Mapear pipelines, buscar oportunidades por etapa, crear y mover deals entre stages.",
    icon: GitBranch,
    tools: ["get_pipelines", "search_opportunities", "get_opportunity", "create_opportunity", "update_opportunity", "delete_opportunity"],
    testPrompt: "Lista todos los pipelines con sus etapas",
    status: "live",
  },
  {
    id: "calendars",
    name: "Calendarios & Citas",
    description: "Listar calendarios, ver eventos agendados y crear appointments vinculados a contactos.",
    icon: Calendar,
    tools: ["get_calendars", "get_calendar_events", "create_appointment"],
    testPrompt: "Muestra los calendarios configurados",
    status: "live",
  },
  {
    id: "workflows",
    name: "Workflows & Automatizaciones",
    description: "Ver workflows activos, agregar o quitar contactos de campañas automatizadas.",
    icon: Zap,
    tools: ["get_workflows", "add_contact_to_workflow", "remove_contact_from_workflow"],
    testPrompt: "¿Qué workflows están activos en esta cuenta?",
    status: "live",
  },
  {
    id: "conversations",
    name: "Conversaciones & Mensajería",
    description: "Historial de SMS/Email, envío de mensajes (con doble confirmación) y asignación de leads.",
    icon: MessageSquare,
    tools: ["get_conversations", "send_message", "get_users", "assign_lead"],
    testPrompt: "Lista los usuarios del equipo de esta cuenta",
    status: "live",
  },
  {
    id: "custom-fields",
    name: "Custom Fields & Tags",
    description: "Mapeo completo de campos personalizados y etiquetas globales de la sub-cuenta.",
    icon: Tag,
    tools: ["get_custom_fields", "update_contact_field", "get_tags"],
    testPrompt: "Lista todos los custom fields de esta locación",
    status: "live",
  },
  {
    id: "funnels",
    name: "Funnels & Sitios Web",
    description: "Explorar embudos de venta y sus páginas. Generador de prompts para webs GHL.",
    icon: Globe,
    tools: ["get_funnels", "get_funnel_pages"],
    testPrompt: "¿Qué funnels tiene esta cuenta?",
    status: "live",
  },
  {
    id: "financial",
    name: "Pagos & Facturación",
    description: "Facturas, productos, suscripciones recurrentes y generación de cobros.",
    icon: DollarSign,
    tools: ["get_invoices", "create_invoice", "get_agency_products", "get_subscriptions"],
    testPrompt: "Lista las facturas emitidas",
    status: "live",
  },
  {
    id: "forms",
    name: "Formularios & Captación",
    description: "Formularios construidos en GHL para captura de leads desde landing pages.",
    icon: FileText,
    tools: ["get_forms"],
    testPrompt: "¿Qué formularios de captación tenemos?",
    status: "live",
  },
  {
    id: "social",
    name: "Social Media & Campañas",
    description: "Cuentas de redes sociales conectadas, publicaciones y campañas de email marketing.",
    icon: Megaphone,
    tools: ["get_social_accounts", "create_social_post", "get_campaigns"],
    testPrompt: "¿Qué cuentas de redes sociales están conectadas?",
    status: "live",
  },
  {
    id: "academy",
    name: "Academia & Cursos",
    description: "Cursos y membresías alojados en la plataforma para clientes.",
    icon: GraduationCap,
    tools: ["get_courses"],
    testPrompt: "Lista los cursos disponibles",
    status: "live",
  },
  {
    id: "system",
    name: "Configuración de Locación",
    description: "Detalles maestros de la sub-cuenta: nombre, dirección, zona horaria, webhooks y media.",
    icon: Building2,
    tools: ["get_location_details", "list_webhooks", "create_webhook", "delete_webhook", "get_links", "get_media_library", "get_reviews", "send_review_request"],
    testPrompt: "Dame los detalles de configuración de esta sub-cuenta",
    status: "live",
  },
];

export default function CapabilitiesPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");

  const totalTools = skillCategories.reduce((sum, cat) => sum + cat.tools.length, 0);

  const filtered = skillCategories.filter(c => 
    c.name.toLowerCase().includes(search.toLowerCase()) || 
    c.description.toLowerCase().includes(search.toLowerCase()) ||
    c.tools.some(t => t.includes(search.toLowerCase()))
  );

  const handleTest = (prompt: string) => {
    // Navigate to chat with the test prompt as a query param
    // The chat page will pick it up
    sessionStorage.setItem("quick_prompt", prompt);
    router.push("/");
  };

  return (
    <main className="bg-slate-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <header className="mb-10">
          <div className="flex items-center gap-4 mb-2">
            <div className="p-3 bg-white rounded-2xl shadow-sm border border-slate-200">
              <Wand2 className="w-8 h-8 text-indigo-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Mapa de Capacidades</h1>
              <p className="text-slate-500 font-medium">
                {skillCategories.length} dominios · {totalTools} herramientas activas conectadas a GHL
              </p>
            </div>
          </div>
          
          <div className="relative mt-8 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input 
              placeholder="Buscar por dominio, herramienta o descripción..." 
              className="pl-10 h-12 bg-white border-slate-200 rounded-xl shadow-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </header>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((cat) => (
            <Card key={cat.id} className="group hover:shadow-xl transition-gpu-200 border-slate-200 overflow-hidden bg-white flex flex-col gpu-layer">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start mb-3">
                  <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100 transition-colors">
                    <cat.icon className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                    <span className="text-[9px] font-bold text-green-600 uppercase tracking-wider">LIVE</span>
                  </div>
                </div>
                <CardTitle className="text-base group-hover:text-indigo-600 transition-colors">{cat.name}</CardTitle>
                <CardDescription className="text-slate-500 text-xs leading-relaxed">
                  {cat.description}
                </CardDescription>
              </CardHeader>
              
              <CardContent className="flex-1 pt-0">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-[0.15em] mb-2">
                  {cat.tools.length} Herramientas
                </p>
                <div className="flex flex-wrap gap-1">
                  {cat.tools.slice(0, 5).map(tool => (
                    <code key={tool} className="text-[9px] bg-slate-50 border border-slate-100 px-1.5 py-0.5 rounded text-slate-500 font-mono">
                      {tool}
                    </code>
                  ))}
                  {cat.tools.length > 5 && (
                    <span className="text-[9px] text-slate-400 font-bold px-1.5 py-0.5">
                      +{cat.tools.length - 5} más
                    </span>
                  )}
                </div>
              </CardContent>

              <CardFooter className="bg-slate-50/50 border-t p-3">
                <Button 
                  onClick={() => handleTest(cat.testPrompt)}
                  variant="ghost" 
                  size="sm" 
                  className="w-full text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 font-bold text-[11px] gap-2"
                >
                  <Bot className="w-3.5 h-3.5" />
                  Probar en Chat
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>

        {/* Summary Banner */}
        <div className="mt-12 bg-indigo-900 rounded-2xl p-8 text-white relative overflow-hidden shadow-2xl shadow-indigo-200">
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-xl text-center md:text-left">
              <h2 className="text-2xl font-bold mb-2 flex items-center gap-2 justify-center md:justify-start">
                <Sparkles className="w-6 h-6 text-indigo-300" />
                Stack Completo de Agencia
              </h2>
              <p className="text-indigo-100 text-sm leading-relaxed">
                Todas las herramientas operan bajo aislamiento por <code className="bg-indigo-700/50 px-1.5 py-0.5 rounded text-indigo-200 text-xs">locationId</code>. 
                Cada compañero conecta su propia cuenta y testea en seguro. El <strong>Cerebro</strong> de la agencia se comparte.
              </p>
            </div>
            <Button 
              onClick={() => router.push("/settings")}
              className="bg-white text-indigo-900 hover:bg-indigo-50 font-bold px-8 h-12 rounded-xl shrink-0"
            >
              Configurar mi Cuenta
            </Button>
          </div>
          
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-20 -mt-20 blur-3xl" />
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-indigo-500/20 rounded-full -ml-10 -mb-10 blur-2xl" />
        </div>
      </div>
    </main>
  );
}

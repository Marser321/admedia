"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  MessageSquare, 
  LayoutTemplate, 
  BrainCircuit, 
  Settings, 
  LogOut, 
  Sparkles, 
  Wand2, 
  BarChart3,
  Bot,
  User,
  ShieldCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppState } from "@/context/AppStateContext";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ActiveClientCard } from "./ActiveClientCard";

const navItems = [
  { name: "Casos Activos", href: "/cases", icon: MessageSquare, exact: false, section: "operations" },
  { name: "Mentor GHL", href: "/", icon: Sparkles, exact: true, section: "operations" },
  { name: "Snapshots", href: "/snapshots", icon: LayoutTemplate, exact: false, section: "configuration" },
  { name: "Prompt Web", href: "/tools/web-builder", icon: Bot, exact: false, section: "configuration" },
  { name: "Cerebro", href: "/brain", icon: BrainCircuit, exact: false, section: "intelligence" },
  { name: "Capacidades", href: "/capabilities", icon: Wand2, exact: false, section: "intelligence" },
  { name: "Configuración", href: "/settings", icon: Settings, exact: false, section: "system" },
];

const adminItems = [
  { name: "Panel Admin", href: "/admin", icon: BarChart3, exact: false },
  { name: "Deployments", href: "/admin/deployments", icon: LayoutTemplate, exact: false },
  { name: "Métricas API", href: "/admin/metrics", icon: BarChart3, exact: false },
  { name: "Skill Gaps", href: "/admin/skill-gaps", icon: Bot, exact: false },
  { name: "Learning Pipeline", href: "/admin/learning-pipeline", icon: Sparkles, exact: false },
  { name: "Seguridad", href: "/admin/security", icon: ShieldCheck, exact: false },
  { name: "Bulk Deploy", href: "/admin/bulk-deploy", icon: LayoutTemplate, exact: false },
];

const sections: Record<string, string> = {
  operations: "OPERACIONES",
  configuration: "CONFIGURACIÓN",
  intelligence: "INTELIGENCIA",
  system: "SISTEMA",
};

export function Sidebar() {
  const pathname = usePathname();
  const { viewMode, isHydrated } = useAppState();
  const segments = pathname.split("/").filter(Boolean);
  const locale = segments[0] === "en" ? "en" : "es";
  const pathWithoutLocale = segments[0] === "es" || segments[0] === "en"
    ? `/${segments.slice(1).join("/")}` || "/"
    : pathname;

  const localizeHref = (href: string) => (href === "/" ? `/${locale}` : `/${locale}${href}`);

  if (!isHydrated) {
    return (
      <div className="w-64 bg-[#0a0c10] h-screen flex flex-col border-r border-slate-800/40 shrink-0">
        <div className="p-6 border-b border-slate-800/40">
          <h1 className="text-xl font-bold text-white flex items-center gap-2 tracking-tight">Inteligencia</h1>
        </div>
      </div>
    );
  }

  const grouped = navItems.reduce((acc, item) => {
    if (!acc[item.section]) acc[item.section] = [];
    acc[item.section].push(item);
    return acc;
  }, {} as Record<string, typeof navItems>);

  return (
    <div className="w-64 bg-[#0a0c10] h-screen flex flex-col text-slate-400 shadow-2xl border-r border-slate-800/40 shrink-0">
      
      {/* Header con Logo e Identidad */}
      <div className="p-6 border-b border-slate-800/30 bg-gradient-to-b from-slate-900/10 to-transparent">
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <div className="w-5 h-5 rounded-full bg-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.6)] flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-white" />
            </div>
          </div>
          <h1 className="text-xl font-extrabold text-white tracking-tighter">
            Inteligencia
          </h1>
        </div>
        <p className="text-[10px] text-indigo-400/80 mt-1 uppercase tracking-[0.2em] font-black">AD Media Solution</p>
      </div>

      {/* Cliente activo (T-33.1) — siempre visible para evitar deploys a la cuenta equivocada */}
      <ActiveClientCard locale={locale} />

      {/* Navegación Principal */}
      <nav className="flex-1 p-4 space-y-7 overflow-y-auto custom-scrollbar">
        {Object.entries(grouped).map(([section, items]) => (
          <div key={section} className="space-y-2">
            <p className="text-[10px] font-black text-slate-600 uppercase tracking-[0.25em] px-3">
              {sections[section]}
            </p>
            <div className="space-y-1">
              {items.map((item) => {
                const localizedHref = localizeHref(item.href);
                const isActive = item.exact
                  ? pathWithoutLocale === item.href
                  : pathWithoutLocale.startsWith(item.href);
                return (
                  <Link
                    key={item.name}
                    href={localizedHref}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-gpu-200 group text-[13px] font-semibold",
                      isActive
                        ? "bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 shadow-[0_4px_20px_rgba(0,0,0,0.2)]"
                        : "hover:bg-slate-800/40 hover:text-white border border-transparent"
                    )}
                  >
                    <item.icon className={cn(
                      "w-4 h-4 transition-gpu group-hover:scale-110", 
                      isActive ? "text-indigo-400" : "text-slate-500 group-hover:text-slate-200"
                    )} />
                    {item.name}
                    {isActive && (
                      <div className="ml-auto w-1 h-1 rounded-full bg-indigo-400 shadow-[0_0_8px_rgba(129,140,248,0.8)]" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {/* Admin section — visible in dev mode */}
        {viewMode === "dev" && (
          <div className="space-y-2">
            <p className="text-[10px] font-black text-amber-600/80 uppercase tracking-[0.25em] px-3">
              EXPERIMENTAL
            </p>
            <div className="space-y-1">
              {adminItems.map((item) => {
                const localizedHref = localizeHref(item.href);
                const isActive = pathWithoutLocale.startsWith(item.href);
                return (
                  <Link
                    key={item.name}
                    href={localizedHref}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-gpu-200 group text-[13px] font-semibold",
                      isActive
                        ? "bg-amber-600/10 text-amber-500 border border-amber-500/20"
                        : "hover:bg-amber-900/10 hover:text-amber-200 border border-transparent"
                    )}
                  >
                    <item.icon className={cn("w-4 h-4", isActive ? "text-amber-500" : "text-slate-500 group-hover:text-amber-400")} />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Footer con Perfil de Usuario */}
      <div className="p-4 border-t border-slate-800/40 bg-slate-900/20">
        <div className="flex items-center gap-3 px-3 py-2 rounded-2xl bg-slate-800/30 border border-slate-700/30 group hover:bg-slate-800/50 transition-gpu cursor-pointer">
          <Avatar className="w-8 h-8 border border-slate-600 transition-gpu group-hover:scale-105">
            <AvatarImage src="/avatar-placeholder.png" />
            <AvatarFallback className="bg-indigo-600 text-[10px] font-bold text-white uppercase">MM</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-slate-200 truncate">Mario Morera</p>
            <p className="text-[10px] text-slate-500 truncate flex items-center gap-1">
              <ShieldCheck className="w-2.5 h-2.5 text-indigo-500" />
              Administrador
            </p>
          </div>
          <Link href={localizeHref("/settings")} aria-label="Abrir configuracion" className="p-1.5 hover:bg-slate-700 rounded-lg text-slate-500 hover:text-white transition-gpu">
            <Settings className="w-3.5 h-3.5" />
          </Link>
        </div>
        
        <Link 
          href="/api/auth/signout"
          className="mt-4 flex items-center justify-center gap-2 w-full py-2 text-[11px] font-bold text-slate-600 hover:text-rose-400 transition-gpu uppercase tracking-widest"
        >
          <LogOut className="w-3 h-3" />
          Salir del sistema
        </Link>
      </div>
    </div>
  );
}

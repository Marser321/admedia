"use client";

import { useState, useEffect } from "react";
import { 
  Settings, 
  User, 
  Key, 
  Bell, 
  Shield, 
  Database, 
  Save,
  RefreshCw,
  Info,
  CheckCircle2,
  AlertCircle,
  Camera,
  Mail,
  Globe,
  Lock,
  ExternalLink,
  ChevronRight,
  Sparkles,
  Zap,
  BookOpen
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAppState } from "@/context/AppStateContext";
import { cn } from "@/lib/utils";

export default function SettingsPage() {
  const { 
    setLocationId, 
    marketingLevel, 
    setMarketingLevel, 
    isTutorMode, 
    setTutorMode 
  } = useAppState();
  
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{type: "success" | "error", message: string} | null>(null);
  
  const [profile, setProfile] = useState({
    name: "Mario Morera",
    email: "mario@admediasolution.com.uy",
    role: "CEO & Solutions Architect",
    company: "AD Media Solution"
  });

  const [ghlApiKey, setGhlApiKey] = useState("");
  const [ghlLocationId, setGhlLocationId] = useState("");
  const [hasStoredKey, setHasStoredKey] = useState(false);
  const [settingsSource, setSettingsSource] = useState<"env" | "stored" | null>(null);
  const [settingsLoadError, setSettingsLoadError] = useState<string | null>(null);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await fetch("/api/settings/ghl/current");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "No se pudo leer la configuracion actual de GHL.");
        }
        if (data.locationId) setGhlLocationId(data.locationId);
        setHasStoredKey(Boolean(data.hasKey));
        setSettingsSource(data.source === "stored" ? "stored" : "env");
        setSettingsLoadError(null);
      } catch (err) {
        console.error("Error loading current settings:", err);
        setSettingsLoadError(err instanceof Error ? err.message : "No se pudo leer la configuracion actual de GHL.");
      }
    };
    loadSettings();
  }, []);

  const handleSaveGhl = async () => {
    setLoading(true);
    setStatus(null);
    try {
      const res = await fetch("/api/settings/ghl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ghlApiKey, locationId: ghlLocationId }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al guardar");

      setStatus({ type: "success", message: "Configuración de GHL actualizada correctamente." });
      setLocationId(ghlLocationId);
      setHasStoredKey(true);
      setSettingsSource("stored");
      setGhlApiKey("");
    } catch (error: any) {
      setStatus({ type: "error", message: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex-1 bg-slate-50/50 overflow-y-auto">
      <div className="max-w-6xl mx-auto p-6 md:p-10 lg:p-12 space-y-10">
        
        {/* Header Institucional */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-indigo-600 font-black text-[10px] uppercase tracking-[0.3em]">
              <Settings className="w-3.5 h-3.5" />
              Sistema de Inteligencia Central
            </div>
            <h1 className="text-4xl font-black text-slate-950 tracking-tighter">
              Configuración
            </h1>
            <p className="text-slate-500 text-sm max-w-md leading-relaxed font-medium">
              Gestiona tu identidad, conexiones de API y el comportamiento pedagógico de tu mentor agéntico.
            </p>
          </div>
          
          <div className="flex items-center gap-3">
             <Badge variant="secondary" className="bg-white border-slate-200 text-slate-500 px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest shadow-sm">
                Versión 1.2.0-beta
             </Badge>
          </div>
        </div>

        {status && (
          <div className={cn(
            "p-4 rounded-2xl flex items-center gap-4 animate-in fade-in slide-in-from-top-4 border shadow-xl transition-gpu-200",
            status.type === "success" 
              ? "bg-emerald-50 text-emerald-900 border-emerald-100 shadow-emerald-500/5" 
              : "bg-rose-50 text-rose-900 border-rose-100 shadow-rose-500/5"
          )}>
            <div className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm",
              status.type === "success" ? "bg-emerald-100 text-emerald-600" : "bg-rose-100 text-rose-600"
            )}>
              {status.type === "success" ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest opacity-60 leading-none mb-1">Estado del Sistema</p>
              <p className="text-sm font-bold">{status.message}</p>
            </div>
          </div>
        )}

        {settingsLoadError && (
          <div className="p-4 rounded-2xl flex items-center gap-4 border bg-amber-50 text-amber-900 border-amber-100 shadow-sm">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-white text-amber-600">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest opacity-60 leading-none mb-1">Configuracion GHL</p>
              <p className="text-sm font-bold">{settingsLoadError}</p>
            </div>
          </div>
        )}

        {/* 
          USO DE TABS VERTICAL: 
          Para que funcione con el componente UI local, usamos orientation="vertical"
          y manejamos el layout con flexbox estándar para evitar conflictos de grid.
        */}
        <Tabs defaultValue="profile" orientation="vertical" className="flex flex-col lg:flex-row gap-12 items-start bg-transparent shadow-none border-none">
          
          {/* Sidebar Interno */}
          <TabsList className="flex flex-col h-auto bg-transparent border-none p-0 space-y-2 lg:w-[280px] shrink-0">
            {[
              { id: "profile", label: "Mi Perfil", icon: User },
              { id: "api", label: "Integraciones GHL", icon: Key },
              { id: "tutor", label: "Preferencias Tutor", icon: Sparkles },
            ].map((tab) => (
              <TabsTrigger 
                key={tab.id}
                value={tab.id} 
                className="w-full justify-start px-5 py-3.5 gap-3 data-[state=active]:bg-white data-[state=active]:shadow-lg data-[state=active]:text-indigo-600 text-slate-500 transition-gpu-200 rounded-2xl border border-transparent data-[state=active]:border-slate-100 group"
              >
                <tab.icon className="w-4 h-4 transition-transform group-hover:scale-110" /> 
                <span className="font-black text-[11px] uppercase tracking-widest">{tab.label}</span>
              </TabsTrigger>
            ))}

            <div className="pt-8 px-5 space-y-4 w-full">
               <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Sistemas</div>
               <div className="space-y-2">
                 <div className="flex items-center gap-3 text-[11px] text-slate-600 bg-white/50 p-4 rounded-2xl border border-slate-200/60 shadow-sm">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="font-bold">GHL Engine Active</span>
                 </div>
                 <div className="flex items-center gap-3 text-[11px] text-slate-400 bg-slate-100/50 p-4 rounded-2xl border border-dashed border-slate-200">
                    <div className="w-2 h-2 rounded-full bg-slate-300" />
                    <span className="font-medium italic">Telegram Disconnected</span>
                 </div>
               </div>
            </div>
          </TabsList>

          <div className="flex-1 w-full space-y-8 min-w-0">
            {/* TABS: PERFIL */}
            <TabsContent value="profile" className="mt-0 space-y-8 outline-none">
              <Card className="border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden bg-white rounded-[32px]">
                <CardHeader className="bg-slate-50/40 border-b border-slate-100 p-10">
                  <div className="flex flex-col md:flex-row gap-8 items-center">
                    <div className="relative group">
                      <div className="absolute -inset-1 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-full blur opacity-20 group-hover:opacity-40 transition duration-500"></div>
                      <Avatar className="w-28 h-28 border-4 border-white shadow-2xl relative">
                        <AvatarImage src="/avatar-placeholder.png" />
                        <AvatarFallback className="bg-indigo-600 text-white text-3xl font-black">MM</AvatarFallback>
                      </Avatar>
                      <Button size="icon" className="absolute bottom-1 right-1 w-9 h-9 rounded-full bg-indigo-600 hover:bg-indigo-700 shadow-lg border-4 border-white transition-transform hover:scale-110 active:scale-95">
                        <Camera className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="text-center md:text-left space-y-2">
                      <h3 className="text-3xl font-black text-slate-900 tracking-tighter">{profile.name}</h3>
                      <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                        <span className="text-slate-500 font-bold text-sm">{profile.role}</span>
                        <Badge variant="outline" className="text-[9px] font-black uppercase tracking-widest px-2.5 py-1 border-indigo-200 text-indigo-700 bg-indigo-50">Staff AD Media</Badge>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-10">
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                      <div className="space-y-3">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Nombre Completo</label>
                        <Input 
                          value={profile.name} 
                          onChange={(e) => setProfile({...profile, name: e.target.value})}
                          className="bg-slate-50/50 focus:bg-white transition-gpu border-slate-200 rounded-2xl h-12 font-bold text-slate-800"
                        />
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Email Corporativo</label>
                        <div className="relative">
                          <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <Input 
                            value={profile.email} 
                            disabled
                            className="bg-slate-100 text-slate-500 pl-11 border-slate-200 cursor-not-allowed rounded-2xl h-12 font-medium"
                          />
                        </div>
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Cargo / Rol</label>
                        <Input 
                          value={profile.role}
                          onChange={(e) => setProfile({...profile, role: e.target.value})}
                          className="bg-slate-50/50 focus:bg-white transition-gpu border-slate-200 rounded-2xl h-12 font-bold text-slate-800"
                        />
                      </div>
                      <div className="space-y-3">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Empresa</label>
                        <div className="relative">
                          <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <Input 
                            value={profile.company} 
                            disabled
                            className="bg-slate-100 text-slate-500 pl-11 border-slate-200 rounded-2xl h-12 font-medium"
                          />
                        </div>
                      </div>
                   </div>
                </CardContent>
                <CardFooter className="bg-slate-50/40 border-t border-slate-100 p-8 flex flex-col md:flex-row justify-between items-center gap-6">
                  <p className="text-[10px] text-slate-400 font-bold italic flex items-center gap-2 max-w-[280px]">
                    <Info className="w-4 h-4 shrink-0 text-slate-300" />
                    Los cambios de perfil se reflejan en las auditorías de sistema y en las comunicaciones externas.
                  </p>
                  <Button className="bg-slate-900 hover:bg-black text-white font-black uppercase tracking-[0.2em] text-[10px] px-8 h-12 rounded-2xl shadow-xl transition-all hover:scale-[1.02] active:scale-[0.98]">
                    Actualizar Perfil
                  </Button>
                </CardFooter>
              </Card>
            </TabsContent>

            {/* TABS: API KEYS */}
            <TabsContent value="api" className="mt-0 outline-none">
              <Card className="border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden bg-white rounded-[32px]">
                <CardHeader className="bg-slate-50/40 border-b border-slate-100 p-10">
                  <div className="flex items-center justify-between gap-6">
                    <div className="space-y-1">
                      <CardTitle className="text-2xl font-black tracking-tighter">Integración GoHighLevel</CardTitle>
                      <CardDescription className="font-medium text-slate-500">Credenciales PIT para la orquestación del mentor.</CardDescription>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Badge className="bg-indigo-600 text-white border-none text-[10px] uppercase font-black tracking-widest py-1.5 px-4 rounded-full">Modo Interno V1</Badge>
                      <Badge variant="outline" className="bg-white border-slate-200 text-slate-600 text-[10px] uppercase font-black tracking-widest py-1.5 px-4 rounded-full">
                        {settingsSource === "stored" ? "Token guardado" : settingsSource === "env" ? "Token por entorno" : "Verificando"}
                      </Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-10 space-y-10">
                  <div className="grid grid-cols-1 gap-8">
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 ml-1">
                        <Lock className="w-3.5 h-3.5 text-indigo-600" />
                        API Token (PIT)
                      </label>
                      <Input 
                        type="password"
                        placeholder={hasStoredKey ? "••••••••••••••••••••••••••••••••" : "Pega tu token aquí..."}
                        value={ghlApiKey}
                        onChange={(e) => setGhlApiKey(e.target.value)}
                        className="font-mono text-sm border-slate-200 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 rounded-2xl h-12"
                      />
                      <p className="text-[10px] text-slate-400 font-medium ml-1">Este token otorga permisos de lectura/escritura al agente sobre tu instancia GHL.</p>
                    </div>

                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 ml-1">
                        <Database className="w-3.5 h-3.5 text-indigo-600" />
                        Location ID Principal
                      </label>
                      <Input 
                        placeholder="Ej: b0x_Fj8v5EwqM4THt1ND"
                        value={ghlLocationId}
                        onChange={(e) => setGhlLocationId(e.target.value)}
                        className="font-mono text-sm border-slate-200 bg-slate-50/50 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 rounded-2xl h-12"
                      />
                    </div>
                  </div>

                  <div className="rounded-[28px] p-8 bg-gradient-to-br from-indigo-50 to-white border border-indigo-100/50 flex items-start gap-5">
                    <div className="w-12 h-12 rounded-2xl bg-white shadow-lg flex items-center justify-center shrink-0 border border-indigo-50">
                      <RefreshCw className="w-6 h-6 text-indigo-600" />
                    </div>
                    <div className="space-y-2">
                      <h4 className="text-sm font-black text-indigo-900 uppercase tracking-tight">Sincronización Multi-Tenant</h4>
                      <p className="text-xs text-indigo-800/70 leading-relaxed font-medium">
                        Tus llaves están encriptadas bajo estándares bancarios. Puedes cambiar de sub-cuenta en tiempo real desde el Topbar una vez configurada la conexión inicial.
                      </p>
                      <button className="inline-flex items-center gap-1.5 text-[10px] font-black text-indigo-600 uppercase tracking-widest hover:underline pt-2">
                        Ver logs de seguridad <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="bg-slate-50/40 border-t border-slate-100 p-8 flex justify-end">
                  <Button 
                    onClick={handleSaveGhl} 
                    disabled={loading || !ghlApiKey || !ghlLocationId}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-[0.2em] text-[10px] px-10 h-14 rounded-2xl shadow-2xl shadow-indigo-200 transition-all hover:scale-[1.02] active:scale-[0.98] gap-3"
                  >
                    {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {loading ? "Sincronizando..." : "Conectar Cuenta Principal"}
                  </Button>
                </CardFooter>
              </Card>
            </TabsContent>

            {/* TABS: TUTOR */}
            <TabsContent value="tutor" className="mt-0 outline-none">
               <Card className="border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden bg-white rounded-[32px]">
                  <CardHeader className="bg-amber-50/30 border-b border-amber-100/50 p-10">
                    <div className="flex items-center gap-6">
                      <div className="p-4 bg-white rounded-[24px] border border-amber-100 shadow-lg shadow-amber-500/5">
                        <Sparkles className="w-10 h-10 text-amber-600" />
                      </div>
                      <div className="space-y-1">
                        <CardTitle className="text-2xl font-black tracking-tighter">Mentoría Estratégica</CardTitle>
                        <CardDescription className="font-medium text-amber-900/60">Define la profundidad pedagógica de tu asistente de marketing.</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-10 space-y-10">
                    <div className="space-y-6">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] ml-1">Nivel de Conocimiento en Marketing</label>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                         {[
                           { id: "beginner", title: "Principiante", desc: "Tutoriales paso a paso, glosario de términos y mapeo visual detallado.", icon: BookOpen },
                           { id: "intermediate", title: "Intermedio", desc: "Enfoque en estrategia de conversión, métricas y optimización activa.", icon: Zap },
                           { id: "expert", title: "Experto", desc: "Ejecución técnica directa, logs profundos y orquestación de APIs.", icon: Shield },
                         ].map((level) => (
                           <button
                             key={level.id}
                             onClick={() => setMarketingLevel(level.id as any)}
                             className={cn(
                               "flex flex-col items-start p-6 rounded-[32px] border-2 text-left transition-gpu-200 relative group overflow-hidden",
                               marketingLevel === level.id 
                                 ? "border-indigo-600 bg-indigo-50/30 ring-4 ring-indigo-500/5 shadow-xl shadow-indigo-500/10" 
                                 : "border-slate-100 hover:border-slate-200 bg-white hover:shadow-lg"
                             )}
                           >
                             <div className={cn(
                               "w-10 h-10 rounded-2xl flex items-center justify-center mb-4 transition-gpu-200",
                               marketingLevel === level.id ? "bg-indigo-600 text-white shadow-lg" : "bg-slate-100 text-slate-400 group-hover:bg-slate-200"
                             )}>
                               <level.icon className="w-5 h-5" />
                             </div>
                             <h4 className={cn("text-sm font-black mb-2 uppercase tracking-tight", marketingLevel === level.id ? "text-indigo-950" : "text-slate-900")}>{level.title}</h4>
                             <p className="text-[10px] font-medium text-slate-500 leading-relaxed">{level.desc}</p>
                             
                             {marketingLevel === level.id && (
                               <div className="absolute top-4 right-4">
                                  <div className="w-2 h-2 rounded-full bg-indigo-600" />
                               </div>
                             )}
                           </button>
                         ))}
                      </div>
                    </div>

                    <div className="rounded-[32px] p-8 bg-slate-50 border border-slate-200 flex items-center justify-between gap-8 transition-gpu-200">
                       <div className="space-y-2">
                          <h4 className="text-sm font-black text-slate-900 uppercase tracking-tight">Modo Tutor Global</h4>
                          <p className="text-xs text-slate-500 font-medium leading-relaxed max-w-sm">Activa explicaciones estratégicas automáticas tras cada comando ejecutado en el CRM.</p>
                       </div>
                       <button 
                         onClick={() => setTutorMode(!isTutorMode)}
                         className={cn(
                           "w-14 h-8 rounded-full transition-gpu-200 p-1 shadow-inner",
                           isTutorMode ? "bg-indigo-600" : "bg-slate-300"
                         )}
                       >
                          <div className={cn(
                            "w-6 h-6 bg-white rounded-full transition-gpu-200 shadow-md transform",
                            isTutorMode ? "translate-x-6" : "translate-x-0"
                          )} />
                       </button>
                    </div>
                  </CardContent>
                  <CardFooter className="bg-amber-50/30 border-t border-amber-100/50 p-8">
                     <p className="text-[10px] text-amber-900/40 font-black italic flex items-center gap-2">
                       <Info className="w-4 h-4 text-amber-600/50" />
                       EL NIVEL SELECCIONADO AJUSTA LA VERBOSIDAD Y EL TONO DEL ASISTENTE EN TIEMPO REAL.
                     </p>
                  </CardFooter>
               </Card>
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </main>
  );
}

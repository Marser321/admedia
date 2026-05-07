"use client";

import { Activity, BookOpen, Globe, MessageSquare, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { parseAsInteger, useQueryState } from "nuqs";
import { AnalyticsGrid } from "@/components/analytics/AnalyticsGrid";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

interface RecentConversation {
  id: string;
  title: string | null;
  locationId: string;
  createdAt: string | number | null;
}

interface AdminStats {
  totalConversations: number;
  totalLocations: number;
  totalActionLogs: number;
  totalLessons: { pending: number; approved: number; rejected: number };
  recentConversations: RecentConversation[];
}

function formatDate(value: RecentConversation["createdAt"]): string {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Sin fecha" : date.toLocaleDateString();
}

export default function AdminPage() {
  const t = useTranslations("Analytics");
  const [locationId, setLocationId] = useQueryState("locationId");
  const [days, setDays] = useQueryState("days", parseAsInteger.withDefault(7));
  const [data, setData] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchStats() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/admin/stats");
        if (!res.ok) throw new Error(`Stats request failed: ${res.status}`);
        const json = (await res.json()) as AdminStats;
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudieron cargar las metricas");
        setData(null);
      } finally {
        setLoading(false);
      }
    }
    void fetchStats();
  }, []);

  const stats = [
    { title: "Conversaciones", value: data?.totalConversations ?? 0, change: "Directo de DB", icon: MessageSquare, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-950/40" },
    { title: "Locaciones GHL", value: data?.totalLocations ?? 0, change: "Multi-tenant", icon: Globe, color: "text-indigo-600", bg: "bg-indigo-50 dark:bg-indigo-950/40" },
    { title: "Lecciones Pendientes", value: data?.totalLessons.pending ?? 0, change: "Learning Loop", icon: BookOpen, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-950/40" },
    { title: "Logs de Accion", value: data?.totalActionLogs ?? 0, change: "Transparencia", icon: Activity, color: "text-green-600", bg: "bg-green-50 dark:bg-green-950/40" },
  ];

  return (
    <section className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 md:p-10">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">{t("title")}</h1>
            <p className="text-slate-500 font-medium">Panel de control institucional y metricas de uso.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <label className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <span className="sr-only">Filtrar por locationId</span>
              <Input
                placeholder="locationId..."
                className="w-[180px] h-9 bg-white dark:bg-slate-900"
                value={locationId || ""}
                onChange={(event) => setLocationId(event.target.value || null)}
              />
            </label>

            <Select value={days.toString()} onValueChange={(value) => setDays(Number.parseInt(value, 10))}>
              <SelectTrigger className="w-[120px] h-9 bg-white dark:bg-slate-900" aria-label="Rango de dias">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">7 dias</SelectItem>
                <SelectItem value="30">30 dias</SelectItem>
                <SelectItem value="90">90 dias</SelectItem>
              </SelectContent>
            </Select>

            <Button variant="outline" className="gap-2 h-9">
              <Settings2 className="w-4 h-4" aria-hidden="true" />
              Configuracion Admin
            </Button>
          </div>
        </header>

        {error && (
          <Card className="border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30">
            <CardHeader>
              <CardTitle className="text-rose-700 dark:text-rose-200">No se pudieron cargar las metricas generales</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-rose-700 dark:text-rose-200">{error}</CardContent>
          </Card>
        )}

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {stats.map((stat) => (
            <Card key={stat.title} className={cn("border-slate-200 dark:border-slate-800 shadow-sm transition-all", loading && "animate-pulse")}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className={cn("p-2 rounded-xl", stat.bg)}>
                    <stat.icon className={cn("w-5 h-5", stat.color)} aria-hidden="true" />
                  </div>
                </div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{stat.title}</p>
                <h2 className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">{loading ? "..." : stat.value}</h2>
                <p className="text-[10px] font-bold text-slate-400 mt-2">{stat.change}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <AnalyticsGrid locationId={locationId || undefined} days={days} />
          </div>

          <Card className="border-slate-200 shadow-sm dark:border-slate-800">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-blue-600" aria-hidden="true" />
                Conversaciones Recientes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {loading ? (
                <div className="py-10 text-center text-slate-400">Cargando...</div>
              ) : (data?.recentConversations.length ?? 0) === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">Sin conversaciones recientes</div>
              ) : (
                data?.recentConversations.map((conversation) => {
                  const title = conversation.title || "Sin titulo";
                  return (
                    <div key={conversation.id} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0 dark:border-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-50 flex items-center justify-center text-xs font-bold text-indigo-600 dark:bg-indigo-950 dark:text-indigo-200">
                          {title.charAt(0)}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate max-w-[120px]">{title}</p>
                          <p className="text-[10px] text-slate-400 font-medium">{conversation.locationId}</p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="text-[9px] bg-indigo-50 text-indigo-600 border-none dark:bg-indigo-950 dark:text-indigo-200">
                        {formatDate(conversation.createdAt)}
                      </Badge>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}

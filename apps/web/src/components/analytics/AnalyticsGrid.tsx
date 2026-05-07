"use client";

import { useEffect, useState } from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type RequestTrend = {
  date: string;
  total: number;
  success: number;
  error: number;
  avgDuration: number;
};

type SkillTrend = {
  date: string;
  invocations: number;
  success: number;
  error: number;
};

type SkillBreakdown = {
  skillName: string;
  invocations: number;
  success: number;
  error: number;
};

type TrendData = {
  requests: RequestTrend[];
  skills: SkillTrend[];
  breakdown: SkillBreakdown[];
  impact: { totalActions: number; timeSavedMin: number };
};

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-full min-h-[180px] items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
      {message}
    </div>
  );
}

export function AnalyticsGrid({ locationId, days = 7 }: { locationId?: string; days?: number }) {
  const t = useTranslations("Analytics");
  const [data, setData] = useState<TrendData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);
      try {
        const query = new URLSearchParams();
        if (locationId) query.set("locationId", locationId);
        query.set("days", days.toString());

        const res = await fetch(`/api/admin/stats/trends?${query.toString()}`);
        if (!res.ok) throw new Error(`Analytics request failed: ${res.status}`);
        const json = (await res.json()) as TrendData;
        setData(json);
      } catch (err) {
        setError(err instanceof Error ? err.message : "No se pudieron cargar las metricas");
        setData(null);
      } finally {
        setLoading(false);
      }
    }
    void fetchData();
  }, [locationId, days]);

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4" aria-label="Cargando analitica">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-[120px] w-full" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card className="border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/30">
        <CardHeader>
          <CardTitle className="text-rose-700 dark:text-rose-200">No se pudo cargar la analitica</CardTitle>
          <CardDescription>{error ?? "Respuesta vacia del servidor"}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const hasRequests = data.requests.length > 0;
  const hasSkills = data.skills.length > 0;
  const hasBreakdown = data.breakdown.length > 0;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-primary/5 border-primary/20">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-bold uppercase tracking-widest">{t("actionsTaken")}</CardDescription>
            <CardTitle className="text-2xl font-black">{data.impact.totalActions}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-green-500/5 border-green-500/20">
          <CardHeader className="pb-2">
            <CardDescription className="text-xs font-bold uppercase tracking-widest">{t("timeSaved")}</CardDescription>
            <CardTitle className="text-2xl font-black">{Math.round(data.impact.timeSavedMin / 60)}h</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("apiActivity")}</CardTitle>
            <CardDescription>{t("successVsErrors")}</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {!hasRequests ? (
              <EmptyChart message="Sin actividad API para este filtro" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.requests} accessibilityLayer>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${value}`} />
                  <Tooltip contentStyle={{ backgroundColor: "var(--background)", borderColor: "var(--border)", borderRadius: "8px" }} itemStyle={{ fontSize: "12px" }} />
                  <Legend iconType="circle" wrapperStyle={{ paddingTop: "20px" }} />
                  <Line type="monotone" dataKey="success" name={t("success")} stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="error" name={t("errors")} stroke="#ef4444" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("aiAgentPerformance")}</CardTitle>
            <CardDescription>{t("skillInvocations")}</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {!hasSkills ? (
              <EmptyChart message="Sin invocaciones registradas" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.skills} accessibilityLayer>
                  <defs>
                    <linearGradient id="colorInvocations" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "var(--background)", borderColor: "var(--border)", borderRadius: "8px" }} />
                  <Area type="monotone" dataKey="invocations" name={t("invocations")} stroke="var(--primary)" fillOpacity={1} fill="url(#colorInvocations)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("latency")}</CardTitle>
          <CardDescription>{t("avgResponseTimeMs")}</CardDescription>
        </CardHeader>
        <CardContent className="h-[200px]">
          {!hasRequests ? (
            <EmptyChart message="Sin datos de latencia" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.requests} accessibilityLayer>
                <XAxis dataKey="date" hide />
                <YAxis hide />
                <Tooltip />
                <Line type="stepAfter" dataKey="avgDuration" name={t("latency")} stroke="var(--primary)" strokeWidth={2} dot />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("effectiveness")}</CardTitle>
          <CardDescription>{t("successVsErrorsBySkill")}</CardDescription>
        </CardHeader>
        <CardContent className="h-[400px]">
          {!hasBreakdown ? (
            <EmptyChart message="Sin desglose por skill" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.breakdown} layout="vertical" margin={{ left: 100 }} accessibilityLayer>
                <CartesianGrid strokeDasharray="3 3" horizontal vertical={false} stroke="var(--border)" />
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="skillName" stroke="var(--muted-foreground)" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "var(--background)", borderColor: "var(--border)", borderRadius: "8px" }} />
                <Legend iconType="circle" />
                <Bar dataKey="success" name={t("success")} fill="#10b981" radius={[0, 4, 4, 0]} barSize={20} />
                <Bar dataKey="error" name={t("errors")} fill="#ef4444" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

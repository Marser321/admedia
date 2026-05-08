"use client";

import { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  Activity,
  RefreshCw,
  AlertTriangle,
  TrendingUp,
  Zap,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";

type EndpointAggregate = {
  endpoint: string;
  count: number;
  successCount: number;
  errorCount: number;
  errorRate: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  minMs: number;
  maxMs: number;
};

type MetricsResponse = {
  windowHours: number;
  totalRequests: number;
  endpoints: EndpointAggregate[];
  throughputByHour: Array<{ hour: string; count: number }>;
  warning?: string;
};

const WINDOW_OPTIONS = [
  { label: "1h", hours: 1 },
  { label: "24h", hours: 24 },
  { label: "7d", hours: 168 },
  { label: "30d", hours: 720 },
];

export default function AdminMetricsPage() {
  const [data, setData] = useState<MetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [windowHours, setWindowHours] = useState(168);

  const fetchMetrics = useMemo(
    () => async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/admin/metrics?windowHours=${windowHours}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "No se pudieron cargar las métricas");
        setData(json as MetricsResponse);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error desconocido");
      } finally {
        setLoading(false);
      }
    },
    [windowHours],
  );

  useEffect(() => {
    fetchMetrics();
  }, [fetchMetrics]);

  const peakHour = useMemo(() => {
    if (!data?.throughputByHour.length) return null;
    return data.throughputByHour.reduce((max, h) => (h.count > max.count ? h : max));
  }, [data]);

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Activity className="w-8 h-8 text-indigo-600" />
              Métricas de API
            </h1>
            <p className="text-slate-500 mt-1">
              Latencias, throughput y error rate por endpoint. Solo personal interno.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex rounded-md border border-slate-200 overflow-hidden">
              {WINDOW_OPTIONS.map((opt) => (
                <button
                  key={opt.hours}
                  onClick={() => setWindowHours(opt.hours)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium transition-colors",
                    windowHours === opt.hours
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-600 hover:bg-slate-50",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Button variant="outline" size="sm" onClick={fetchMetrics} disabled={loading}>
              <RefreshCw className={cn("w-4 h-4 mr-2", loading && "animate-spin")} />
              Refrescar
            </Button>
          </div>
        </div>

        {loading && !data && (
          <Card>
            <CardContent className="flex items-center justify-center py-12 gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              <p className="text-slate-500">Calculando métricas...</p>
            </CardContent>
          </Card>
        )}

        {error && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="py-6 text-red-700 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              {error}
            </CardContent>
          </Card>
        )}

        {data?.warning && (
          <Card className="border-amber-200 bg-amber-50">
            <CardContent className="py-4 text-amber-800 text-sm flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <p>{data.warning}</p>
            </CardContent>
          </Card>
        )}

        {data && data.endpoints.length === 0 && !data.warning && (
          <Card>
            <CardContent className="py-12 text-center text-slate-500">
              <Activity className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p>No hay métricas registradas en este período.</p>
              <p className="text-xs mt-1">
                Las métricas se persisten cuando una API route usa <code>withMetrics()</code>.
              </p>
            </CardContent>
          </Card>
        )}

        {data && data.endpoints.length > 0 && (
          <>
            {/* KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <KpiCard
                icon={Zap}
                label="Total requests"
                value={data.totalRequests.toLocaleString("es")}
                hint={`Últimas ${data.windowHours}h`}
                color="indigo"
              />
              <KpiCard
                icon={TrendingUp}
                label="Endpoints únicos"
                value={data.endpoints.length.toString()}
                hint="Top mostrados: 50"
                color="emerald"
              />
              <KpiCard
                icon={Clock}
                label="Pico (24h)"
                value={peakHour ? peakHour.count.toLocaleString("es") : "—"}
                hint={peakHour ? new Date(peakHour.hour).toLocaleString("es", { dateStyle: "short", timeStyle: "short" }) : "—"}
                color="amber"
              />
            </div>

            {/* Tabla por endpoint */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">
                  Endpoints ordenados por throughput
                </CardTitle>
              </CardHeader>
              <CardContent className="px-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-y">
                      <tr className="text-left text-xs text-slate-500 uppercase tracking-wider">
                        <th className="px-4 py-2">Endpoint</th>
                        <th className="px-3 py-2 text-right">Reqs</th>
                        <th className="px-3 py-2 text-right">Errors</th>
                        <th className="px-3 py-2 text-right">Err%</th>
                        <th className="px-3 py-2 text-right">avg</th>
                        <th className="px-3 py-2 text-right">p50</th>
                        <th className="px-3 py-2 text-right">p95</th>
                        <th className="px-3 py-2 text-right">p99</th>
                        <th className="px-3 py-2 text-right">max</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.endpoints.map((e) => (
                        <tr key={e.endpoint} className="border-b hover:bg-slate-50">
                          <td className="px-4 py-2 font-mono text-xs">{e.endpoint}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{e.count}</td>
                          <td className="px-3 py-2 text-right tabular-nums text-red-600">
                            {e.errorCount > 0 ? e.errorCount : "—"}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {e.errorRate > 0 ? (
                              <Badge
                                className={cn(
                                  "text-[10px]",
                                  e.errorRate > 5
                                    ? "bg-red-100 text-red-800"
                                    : "bg-amber-100 text-amber-800",
                                )}
                              >
                                {e.errorRate}%
                              </Badge>
                            ) : (
                              <span className="text-slate-400">0%</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">{e.avgMs}ms</td>
                          <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                            {e.p50Ms}ms
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            <span className={cn(e.p95Ms > 2000 && "text-amber-600 font-medium")}>
                              {e.p95Ms}ms
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            <span className={cn(e.p99Ms > 5000 && "text-red-600 font-medium")}>
                              {e.p99Ms}ms
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-slate-500">
                            {e.maxMs}ms
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Throughput sparkline simple */}
            {data.throughputByHour.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Throughput por hora (últimas 24h)</CardTitle>
                </CardHeader>
                <CardContent>
                  <ThroughputBars data={data.throughputByHour} />
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  hint,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  hint: string;
  color: "indigo" | "emerald" | "amber";
}) {
  const colorMap = {
    indigo: "text-indigo-600 bg-indigo-50",
    emerald: "text-emerald-600 bg-emerald-50",
    amber: "text-amber-600 bg-amber-50",
  };
  return (
    <Card>
      <CardContent className="p-4 flex items-start gap-3">
        <div className={cn("p-2 rounded-lg", colorMap[color])}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 truncate">{value}</p>
          <p className="text-[10px] text-slate-400 mt-1">{hint}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function ThroughputBars({ data }: { data: Array<{ hour: string; count: number }> }) {
  const maxCount = Math.max(...data.map((d) => d.count), 1);
  return (
    <div className="flex items-end gap-1 h-32">
      {data.map((d) => (
        <div
          key={d.hour}
          className="flex-1 flex flex-col items-center justify-end gap-1 group"
          title={`${new Date(d.hour).toLocaleString("es")}: ${d.count} reqs`}
        >
          <div
            className="w-full bg-indigo-500 hover:bg-indigo-600 rounded-t transition-colors"
            style={{ height: `${(d.count / maxCount) * 100}%`, minHeight: "2px" }}
          />
          <span className="text-[9px] text-slate-400 hidden group-hover:block whitespace-nowrap">
            {d.count}
          </span>
        </div>
      ))}
    </div>
  );
}

"use client";

import { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  PackageCheck,
  Filter,
} from "lucide-react";
import { cn } from "@/lib/utils";

type DeploymentRow = {
  id: string;
  locationId: string;
  snapshotId: string;
  version: number;
  status: "success" | "failed" | "partial";
  deployedAt: number | string | null;
  deployedBy: string | null;
  deployedByName: string | null;
  deployedByEmail: string | null;
  manifest: unknown;
};

type DeploymentsResponse = {
  deployments: DeploymentRow[];
  pagination: { limit: number; offset: number; returned: number };
};

export default function AdminDeploymentsPage() {
  const [data, setData] = useState<DeploymentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Filtros
  const [filterLocation, setFilterLocation] = useState("");
  const [filterStatus, setFilterStatus] = useState<"" | "success" | "failed" | "partial">("");

  const fetchDeployments = useMemo(
    () => async () => {
      setLoading(true);
      setError(null);
      try {
        const qs = new URLSearchParams();
        if (filterLocation.trim()) qs.set("locationId", filterLocation.trim());
        if (filterStatus) qs.set("status", filterStatus);
        qs.set("limit", "50");
        const res = await fetch(`/api/admin/deployments?${qs.toString()}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "No se pudo cargar el historial");
        setData(json as DeploymentsResponse);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error desconocido");
      } finally {
        setLoading(false);
      }
    },
    [filterLocation, filterStatus],
  );

  useEffect(() => {
    fetchDeployments();
  }, [fetchDeployments]);

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <PackageCheck className="w-8 h-8 text-indigo-600" />
              Historial de Deploys
            </h1>
            <p className="text-slate-500 mt-1">
              Auditoría de snapshots aplicados a sub-cuentas GHL. Solo personal interno.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchDeployments}
            disabled={loading}
          >
            <RefreshCw className={cn("w-4 h-4 mr-2", loading && "animate-spin")} />
            Refrescar
          </Button>
        </div>

        {/* Filtros */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Filter className="w-4 h-4" />
              Filtros
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 mb-1 block">Location ID</label>
              <Input
                placeholder="ej: GVbP9p3Q..."
                value={filterLocation}
                onChange={(e) => setFilterLocation(e.target.value)}
                className="h-9"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600 mb-1 block">Status</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
                className="w-full h-9 rounded-md border border-slate-200 px-3 text-sm bg-white"
              >
                <option value="">Todos</option>
                <option value="success">Exitosos</option>
                <option value="partial">Parciales</option>
                <option value="failed">Fallidos</option>
              </select>
            </div>
            <div className="flex items-end">
              <Button
                onClick={fetchDeployments}
                disabled={loading}
                className="h-9 w-full"
              >
                Aplicar
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Resultado */}
        {loading && !data && (
          <Card>
            <CardContent className="flex items-center justify-center py-12 gap-3">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              <p className="text-slate-500">Cargando historial...</p>
            </CardContent>
          </Card>
        )}

        {error && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="py-6 text-red-700 text-sm">
              {error}
            </CardContent>
          </Card>
        )}

        {data && data.deployments.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center text-slate-500">
              <PackageCheck className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p>No hay deployments con los filtros actuales.</p>
            </CardContent>
          </Card>
        )}

        {data && data.deployments.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">
                {data.deployments.length} deployment{data.deployments.length !== 1 ? "s" : ""} (límite {data.pagination.limit})
              </CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-y">
                    <tr className="text-left text-xs text-slate-500 uppercase tracking-wider">
                      <th className="px-4 py-2 w-8"></th>
                      <th className="px-4 py-2">Fecha</th>
                      <th className="px-4 py-2">Snapshot</th>
                      <th className="px-4 py-2">Cliente (locationId)</th>
                      <th className="px-4 py-2">Dev</th>
                      <th className="px-4 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.deployments.map((row) => (
                      <DeploymentRow
                        key={row.id}
                        row={row}
                        expanded={expandedId === row.id}
                        onToggle={() => setExpandedId(expandedId === row.id ? null : row.id)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}

function DeploymentRow({
  row,
  expanded,
  onToggle,
}: {
  row: DeploymentRow;
  expanded: boolean;
  onToggle: () => void;
}) {
  const date =
    row.deployedAt != null
      ? new Date(typeof row.deployedAt === "number" ? row.deployedAt : row.deployedAt).toLocaleString("es", {
          dateStyle: "short",
          timeStyle: "short",
        })
      : "—";

  return (
    <>
      <tr
        className="border-b cursor-pointer hover:bg-slate-50"
        onClick={onToggle}
      >
        <td className="px-4 py-3">
          {expanded ? (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400" />
          )}
        </td>
        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{date}</td>
        <td className="px-4 py-3">
          <span className="font-mono text-xs">{row.snapshotId}</span>
          <Badge variant="outline" className="ml-2 text-[10px]">v{row.version}</Badge>
        </td>
        <td className="px-4 py-3 font-mono text-xs text-slate-600">{row.locationId}</td>
        <td className="px-4 py-3 text-slate-600">
          {row.deployedByName || row.deployedByEmail || (
            <span className="text-slate-400 italic">—</span>
          )}
        </td>
        <td className="px-4 py-3">
          <StatusBadge status={row.status} />
        </td>
      </tr>
      {expanded && (
        <tr className="bg-slate-50/50">
          <td colSpan={6} className="px-4 py-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500 uppercase">Manifest</p>
              <pre className="text-xs bg-white border rounded p-3 overflow-x-auto max-h-96">
                {JSON.stringify(row.manifest, null, 2)}
              </pre>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function StatusBadge({ status }: { status: DeploymentRow["status"] }) {
  if (status === "success") {
    return (
      <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
        <CheckCircle2 className="w-3 h-3 mr-1" />
        Success
      </Badge>
    );
  }
  if (status === "partial") {
    return (
      <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
        <AlertTriangle className="w-3 h-3 mr-1" />
        Partial
      </Badge>
    );
  }
  return (
    <Badge className="bg-red-100 text-red-800 hover:bg-red-100">
      <XCircle className="w-3 h-3 mr-1" />
      Failed
    </Badge>
  );
}

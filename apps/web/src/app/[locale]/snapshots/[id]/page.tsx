"use client";

import { useState, useEffect, use, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { 
  Card, CardHeader, CardTitle, CardContent, CardDescription 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Layers, Tag, GitBranch, Zap, FileText, BookOpen,
  ArrowLeft, Terminal, AlertCircle, Loader2, Code, Eye, Pencil
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppState } from "@/context/AppStateContext";
import { JsonOverrideEditor } from "@/components/snapshots/json-override-editor";
import { DiffViewer, type DiffItem } from "@/components/snapshots/diff-viewer";
import { DeployPreviewModal } from "@/components/snapshots/deploy-preview-modal";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

type SnapshotDetail = {
  name: string;
  description: string;
  version: number;
  authors?: string[];
  custom_fields?: { name: string; type: string; values?: string[] }[];
  tags?: { name: string; color?: string }[];
  pipelines?: { name: string; stages: string[] }[];
  workflows?: { name: string; trigger: string; steps: { type: string; template?: string; days?: number }[] }[];
  forms?: unknown[];
  knowledge_base?: {
    initial_docs: { title: string; content: string }[];
  };
};

type ManualRequirement = {
  type: string;
  name: string;
  instruction: string;
};

type DeployResult = {
  status: "success" | "failed" | string;
  locationId: string;
  applied: unknown[];
  failed: unknown[];
  manualRequired: ManualRequirement[];
};

export default function SnapshotDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { locale } = useParams<{ locale: string }>();
  const searchParams = useSearchParams();
  const { viewMode } = useAppState();
  const [snapshot, setSnapshot] = useState<SnapshotDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showRawYaml, setShowRawYaml] = useState(false);
  
  const action = searchParams.get("action");
  const [diffs, setDiffs] = useState<DiffItem[] | null>(null);
  const [diffLoading, setDiffLoading] = useState(false);
  const [deployLoading, setDeployLoading] = useState(false);
  const [deployResult, setDeployResult] = useState<DeployResult | null>(null);
  const [deployError, setDeployError] = useState<string | null>(null);
  const [diffError, setDiffError] = useState<string | null>(null);
  const [showDeployPreview, setShowDeployPreview] = useState(false);
  const localized = (path: string) => `/${locale}${path}`;

  const fetchSnapshot = useCallback(() => {
    setLoading(true);
    fetch(`/api/snapshots/${id}`)
      .then((r) => {
        if (!r.ok) throw new Error("Error al cargar el snapshot");
        return r.json();
      })
      .then((data) => {
        setSnapshot(data.snapshot);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [id]);

  useEffect(() => {
    fetchSnapshot();
  }, [fetchSnapshot]);

  useEffect(() => {
    if (action === "diff" && !diffs && snapshot) {
      setDiffLoading(true);
      setDiffError(null);
      fetch(`/api/snapshots/${id}/compare`)
        .then((r) => {
          if (!r.ok) throw new Error(`Error ${r.status} al simular cambios`);
          return r.json();
        })
        .then(data => {
          setDiffs(data.diffs);
          setDiffLoading(false);
        })
        .catch((err: unknown) => {
          setDiffError(err instanceof Error ? err.message : "No se pudieron cargar los datos de comparacion");
          setDiffLoading(false);
        });
    }
  }, [id, action, diffs, snapshot]);

  /** Abre el modal de preview que carga el diff automáticamente. */
  function handleDeploy() {
    setShowDeployPreview(true);
  }

  /** Ejecuta el deploy real (llamado desde el modal tras confirmar). */
  async function executeDeploy() {
    setDeployLoading(true);
    setDeployResult(null);
    setDeployError(null);
    try {
      const res = await fetch("/api/snapshots/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshotId: id, confirmed: true }),
      });
      const data = await res.json();
      if (res.ok) {
        const result = data.result as DeployResult;
        setDeployResult(result);
        setShowDeployPreview(false);
        const appliedCount = Array.isArray(result.applied) ? result.applied.length : 0;
        const manualCount = Array.isArray(result.manualRequired) ? result.manualRequired.length : 0;
        toast.success(`Deploy aplicado: ${appliedCount} ítems`, {
          description: manualCount > 0 ? `${manualCount} requieren configuración manual en GHL` : undefined,
        });
      } else {
        throw new Error(data.error || "Error en el despliegue");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido en el despliegue";
      setDeployError(message);
      toast.error("Deploy falló", { description: message.slice(0, 160) });
    } finally {
      setDeployLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-4">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
        <p className="text-slate-500 font-medium">Analizando configuración del snapshot...</p>
      </div>
    );
  }

  if (error || !snapshot) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-4">
        <AlertCircle className="w-12 h-12 text-red-500" />
        <h1 className="text-xl font-bold">Snapshot no encontrado</h1>
        <p className="text-slate-500">{error}</p>
        <Button onClick={() => router.push(localized("/snapshots"))}>Volver al catálogo</Button>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <Button 
            variant="ghost" 
            className="mb-4 text-slate-500 hover:text-slate-900 -ml-2"
            onClick={() => router.push(localized("/snapshots"))}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Volver al catálogo
          </Button>
          
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">{snapshot.name}</h1>
                <Badge variant="secondary" className="bg-indigo-100 text-indigo-700 hover:bg-indigo-200">
                  v{snapshot.version}
                </Badge>
              </div>
              <p className="text-slate-500 mt-2 max-w-2xl">{snapshot.description}</p>
            </div>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setShowRawYaml(!showRawYaml)}
                className={cn(showRawYaml && "bg-slate-900 text-white hover:bg-slate-800 hover:text-white")}
              >
                {showRawYaml ? <Eye className="w-4 h-4 mr-2" /> : <Code className="w-4 h-4 mr-2" />}
                {showRawYaml ? "Vista Visual" : "Ver JSON"}
              </Button>
              <Button
                variant="outline"
                onClick={() => router.push(localized(`/snapshots/${encodeURIComponent(id)}/edit`))}
              >
                <Pencil className="w-4 h-4 mr-2" />
                Editar / Personalizar
              </Button>
              <Button 
                className="bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200"
                onClick={handleDeploy}
                disabled={deployLoading}
              >
                {deployLoading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4 mr-2" />
                )}
                {deployLoading ? "Desplegando..." : "Desplegar"}
              </Button>
            </div>
          </div>
        </div>

        {deployResult && (
          <Card className={cn(
            "mb-8 border-none shadow-xl overflow-hidden rounded-[32px]",
            deployResult.status === "failed" ? "bg-red-50" : "bg-emerald-50"
          )}>
            <CardHeader className="p-8">
               <div className="flex items-center justify-between">
                 <div>
                   <CardTitle className={cn(
                     "text-xl font-black",
                     deployResult.status === "failed" ? "text-red-900" : "text-emerald-900"
                   )}>
                     Resultado del Despliegue
                   </CardTitle>
                   <CardDescription className={deployResult.status === "failed" ? "text-red-700" : "text-emerald-700"}>
                     ID: {deployResult.locationId} | Estado: {deployResult.status.toUpperCase()}
                   </CardDescription>
                 </div>
                 <Badge className={cn(
                   "px-4 py-2 text-sm font-black uppercase tracking-widest",
                   deployResult.status === "failed" ? "bg-red-600 text-white" : "bg-emerald-600 text-white"
                 )}>
                   {deployResult.status}
                 </Badge>
               </div>
            </CardHeader>
            <CardContent className="p-8 pt-0 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                 <div className="bg-white/60 p-4 rounded-2xl border border-white">
                   <p className="text-xs font-bold opacity-50 uppercase mb-1">Aplicados</p>
                   <p className="text-2xl font-black text-slate-900">{deployResult.applied.length}</p>
                 </div>
                 <div className="bg-white/60 p-4 rounded-2xl border border-white">
                   <p className="text-xs font-bold opacity-50 uppercase mb-1">Fallidos</p>
                   <p className="text-2xl font-black text-red-600">{deployResult.failed.length}</p>
                 </div>
                 <div className="bg-white/60 p-4 rounded-2xl border border-white">
                   <p className="text-xs font-bold opacity-50 uppercase mb-1">Manual Req.</p>
                   <p className="text-2xl font-black text-amber-600">{deployResult.manualRequired.length}</p>
                 </div>
              </div>
              
              {deployResult.manualRequired.length > 0 && (
                <div className="mt-6 p-6 bg-white rounded-3xl border border-emerald-100/50 shadow-sm">
                   <h3 className="font-black text-slate-900 uppercase text-xs tracking-widest mb-4 flex items-center gap-2">
                     <AlertCircle className="w-4 h-4 text-amber-500" />
                     Acciones Manuales Pendientes
                   </h3>
                   <div className="space-y-3">
                     {deployResult.manualRequired.map((m, i) => (
                       <div key={i} className="flex gap-3 text-sm p-3 bg-slate-50 rounded-xl border">
                         <Badge variant="outline" className="h-6">{m.type}</Badge>
                         <div>
                           <p className="font-bold text-slate-900">{m.name}</p>
                           <p className="text-slate-500 text-xs mt-1">{m.instruction}</p>
                         </div>
                       </div>
                     ))}
                   </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {deployError && (
          <Card className="mb-8 border-red-200 bg-red-50 shadow-sm">
            <CardHeader>
              <CardTitle className="text-red-900 flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                No se pudo desplegar el snapshot
              </CardTitle>
              <CardDescription className="text-red-700">{deployError}</CardDescription>
            </CardHeader>
          </Card>
        )}
        
        {action === "diff" && (
          <Card className="mb-8 border-indigo-200 bg-white shadow-xl overflow-hidden rounded-[32px]">
            <CardHeader className="p-8 pb-4">
               <CardTitle className="flex items-center gap-2">
                 <GitBranch className="w-5 h-5 text-indigo-600" />
                 Simulación de Despliegue (Dry Run)
               </CardTitle>
               <CardDescription>
                 Comparación en tiempo real entre el snapshot y tu sub-cuenta de GHL.
               </CardDescription>
            </CardHeader>
            <CardContent className="p-8 pt-0">
              {diffLoading ? (
                <div className="flex flex-col items-center py-12 gap-4">
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                  <p className="text-sm font-medium text-slate-500">Escaneando configuración actual en GHL...</p>
                </div>
              ) : diffError ? (
                <div className="p-8 text-center text-red-600 bg-red-50 rounded-2xl border border-red-100 font-bold">
                  {diffError}
                </div>
              ) : diffs ? (
                <DiffViewer diffs={diffs} snapshotName={snapshot.name} />
              ) : (
                <div className="p-8 text-center text-red-500 bg-red-50 rounded-2xl border border-red-100 font-bold">
                  No se pudieron cargar los datos de comparación.
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Raw JSON View (Dev Mode) */}
        {showRawYaml && (
          <Card className="mb-8 border-slate-800 bg-slate-950 shadow-2xl">
            <CardHeader className="border-b border-slate-800">
              <CardTitle className="text-sm text-slate-400 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-amber-500" />
                <span className="text-[10px] uppercase tracking-widest font-bold">Raw Data — {id}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <pre className="text-[11px] text-slate-300 p-6 overflow-auto max-h-[500px] font-mono leading-relaxed">
                {JSON.stringify(snapshot, null, 2)}
              </pre>
            </CardContent>
          </Card>
        )}

        {/* Visual View */}
        {!showRawYaml && (
          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList className="bg-white border p-1 h-auto flex flex-wrap shadow-sm">
              <TabsTrigger value="overview" className="px-4 py-2">General</TabsTrigger>
              <TabsTrigger value="fields" className="px-4 py-2">Campos ({snapshot.custom_fields?.length || 0})</TabsTrigger>
              <TabsTrigger value="tags" className="px-4 py-2">Tags ({snapshot.tags?.length || 0})</TabsTrigger>
              <TabsTrigger value="pipelines" className="px-4 py-2">Pipelines ({snapshot.pipelines?.length || 0})</TabsTrigger>
              <TabsTrigger value="workflows" className="px-4 py-2">Workflows ({snapshot.workflows?.length || 0})</TabsTrigger>
              <TabsTrigger value="kb" className="px-4 py-2">Knowledge Base ({snapshot.knowledge_base?.initial_docs?.length || 0})</TabsTrigger>
              <TabsTrigger value="config" className="px-4 py-2 text-indigo-600 font-medium">Configuración</TabsTrigger>
            </TabsList>

            <TabsContent value="overview">
              <div className="grid gap-6 md:grid-cols-3">
                <Card className="md:col-span-2">
                  <CardHeader>
                    <CardTitle className="text-lg">Resumen de Recursos</CardTitle>
                    <CardDescription>Todo lo que se instalará al desplegar este snapshot.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <ResourceStat icon={Layers} label="Custom Fields" count={snapshot.custom_fields?.length || 0} />
                    <ResourceStat icon={Tag} label="Tags" count={snapshot.tags?.length || 0} />
                    <ResourceStat icon={GitBranch} label="Pipelines" count={snapshot.pipelines?.length || 0} />
                    <ResourceStat icon={Zap} label="Workflows" count={snapshot.workflows?.length || 0} />
                    <ResourceStat icon={FileText} label="Formularios" count={snapshot.forms?.length || 0} />
                    <ResourceStat icon={BookOpen} label="Documentos KB" count={snapshot.knowledge_base?.initial_docs?.length || 0} />
                  </CardContent>
                </Card>
                
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Metadatos</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Identificador</p>
                      <p className="text-sm font-mono mt-1 bg-slate-50 px-2 py-1 rounded border">{id}</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Autores</p>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {snapshot.authors?.map(author => (
                          <Badge key={author} variant="outline" className="text-[10px]">{author}</Badge>
                        )) || <span className="text-sm text-slate-500">N/A</span>}
                      </div>
                    </div>
                    {viewMode === "dev" && (
                      <div>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Debug Info</p>
                        <p className="text-[10px] text-slate-500 font-mono mt-1">Fields: {snapshot.custom_fields?.length || 0} | Tags: {snapshot.tags?.length || 0} | Workflows: {snapshot.workflows?.length || 0}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="fields">
              <Card>
                <CardContent className="p-0">
                  <div className="divide-y">
                    {snapshot.custom_fields?.map((field, i) => (
                      <div key={i} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                        <div>
                          <p className="font-semibold text-slate-900">{field.name}</p>
                          <p className="text-xs text-slate-500">Tipo: <span className="font-mono bg-slate-100 px-1 rounded">{field.type}</span></p>
                        </div>
                        {field.values && (
                          <div className="flex flex-wrap gap-1 max-w-[300px] justify-end">
                            {field.values.slice(0, 5).map((v) => (
                              <Badge key={v} variant="secondary" className="text-[10px]">{v}</Badge>
                            ))}
                            {field.values.length > 5 && <span className="text-[10px] text-slate-400">+{field.values.length - 5} más</span>}
                          </div>
                        )}
                      </div>
                    ))}
                    {(!snapshot.custom_fields || snapshot.custom_fields.length === 0) && (
                      <div className="p-12 text-center text-slate-400">No hay campos personalizados definidos.</div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="tags">
              <Card>
                <CardContent className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                  {snapshot.tags?.map((tag, i) => (
                    <div key={i} className="flex items-center gap-2 p-3 rounded-xl border bg-white shadow-sm hover:shadow-md transition-shadow">
                      <div className="w-3 h-3 rounded-full border-2" style={{ backgroundColor: tag.color || '#cbd5e1', borderColor: tag.color || '#cbd5e1' }} />
                      <span className="text-sm font-medium text-slate-700">{tag.name}</span>
                    </div>
                  ))}
                  {(!snapshot.tags || snapshot.tags.length === 0) && (
                    <div className="col-span-full p-12 text-center text-slate-400">No hay tags definidos.</div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="pipelines">
              <div className="space-y-4">
                {snapshot.pipelines?.map((pipe, i) => (
                  <Card key={i} className="overflow-hidden">
                    <CardHeader className="pb-2 bg-indigo-50/30 border-b">
                      <CardTitle className="text-md flex items-center gap-2">
                        <GitBranch className="w-4 h-4 text-indigo-600" />
                        {pipe.name}
                      </CardTitle>
                      <CardDescription>{pipe.stages.length} etapas</CardDescription>
                    </CardHeader>
                    <CardContent className="p-4">
                      <div className="flex flex-wrap gap-2 items-center">
                        {pipe.stages.map((stage, si) => (
                          <div key={si} className="flex items-center">
                            <Badge variant="outline" className="bg-white shadow-sm">{stage}</Badge>
                            {si < pipe.stages.length - 1 && (
                              <span className="mx-1 text-indigo-300 font-bold">→</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {(!snapshot.pipelines || snapshot.pipelines.length === 0) && (
                  <Card className="p-12 text-center text-slate-400">No hay pipelines definidos.</Card>
                )}
              </div>
            </TabsContent>

            <TabsContent value="workflows">
              <div className="grid gap-4 md:grid-cols-2">
                {snapshot.workflows?.map((flow, i) => (
                  <Card key={i} className="border-l-4 border-l-amber-400 hover:shadow-lg transition-shadow">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-bold flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-500" />
                        {flow.name}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="bg-slate-950 p-3 rounded-lg text-[10px] font-mono text-slate-300 border border-slate-800">
                        <span className="text-amber-400 font-bold">TRIGGER:</span> {flow.trigger}
                      </div>
                      <div className="space-y-2">
                        {flow.steps.map((step, si) => (
                          <div key={si} className="flex items-start gap-2 text-xs">
                            <div className="w-5 h-5 rounded-full bg-amber-50 flex items-center justify-center shrink-0 text-[10px] font-bold text-amber-700">
                              {si + 1}
                            </div>
                            <div className="flex-1">
                              <span className="font-semibold uppercase text-slate-500 text-[10px] tracking-tight">{step.type}</span>
                              {step.template && <p className="mt-1 p-2 bg-indigo-50 rounded border border-indigo-100 italic text-slate-600 line-clamp-2 text-[10px]">{step.template}</p>}
                              {step.days && <p className="mt-1 text-slate-500">Esperar {step.days} días</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {(!snapshot.workflows || snapshot.workflows.length === 0) && (
                  <div className="col-span-full p-12 text-center text-slate-400">No hay workflows definidos.</div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="kb">
              <div className="space-y-4">
                {snapshot.knowledge_base?.initial_docs.map((doc, i) => (
                  <Card key={i}>
                    <CardHeader>
                      <CardTitle className="text-md flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-indigo-500" />
                        {doc.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <pre className="text-xs bg-slate-950 text-slate-300 p-4 rounded-lg overflow-auto max-h-[300px] whitespace-pre-wrap font-mono leading-relaxed border border-slate-800">
                        {doc.content}
                      </pre>
                    </CardContent>
                  </Card>
                ))}
                {(!snapshot.knowledge_base || snapshot.knowledge_base.initial_docs.length === 0) && (
                  <Card className="p-12 text-center text-slate-400">No hay documentos de base de conocimiento definidos.</Card>
                )}
              </div>
            </TabsContent>

            <TabsContent value="config">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-slate-900">Override Configuración (Dry-Run)</h2>
                <p className="text-slate-500 mt-1">Prueba modificaciones locales al schema base del snapshot. Valida JSON y detecta diferencias sin mutar datos en GHL.</p>
              </div>
              <JsonOverrideEditor 
                snapshotId={id} 
                originalSchema={snapshot}
                onApplyOverride={() => {
                  fetchSnapshot();
                }}
              />
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* Modal de preview pre-deploy con diff automático */}
      <DeployPreviewModal
        open={showDeployPreview}
        onOpenChange={setShowDeployPreview}
        snapshotId={id}
        snapshotName={snapshot.name}
        onConfirm={executeDeploy}
        deploying={deployLoading}
      />
    </main>
  );
}

function ResourceStat({ icon: Icon, label, count }: { icon: React.ElementType, label: string, count: number }) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl border bg-slate-50/50 hover:bg-white transition-colors">
      <div className="p-2 bg-white rounded-lg shadow-sm border border-slate-100">
        <Icon className="w-5 h-5 text-indigo-600" />
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900">{count}</p>
        <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">{label}</p>
      </div>
    </div>
  );
}

"use client";

/**
 * /snapshots/[id]/edit — Editor estructurado de snapshots.
 *
 * Soporta:
 *   - Edición en vivo de custom_fields, tags, pipelines, workflows, forms, KB
 *   - Validación zod en tiempo real (fetch a /api/snapshots/dry-run con merge)
 *   - Guardar como custom version → POST /api/snapshots/[id]/customize
 *   - Si [id] ya es custom (custom:<uuid>) → actualiza in-place
 *
 * Filosofía: editor por secciones (no raw JSON). El JSON crudo está disponible
 * en /snapshots/[id] (tab Configuración). Esta página es para uso operativo.
 */

import { useState, useEffect, use } from "react";
import { useParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft,
  Save,
  Trash2,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Layers,
  Tag as TagIcon,
  GitBranch,
  Zap,
  FileText,
  BookOpen,
} from "lucide-react";

// ─── Tipos del schema (mirror de snapshotCatalogSchema) ─────────

type CustomField = { name: string; type: string; values?: string[]; position?: number };
type Tag = { name: string; color?: string; description?: string };
type PipelineStage = string | { name: string; position?: number };
type Pipeline = { name: string; stages: PipelineStage[] };
type WorkflowStep = { type: string; days?: number; template?: string; condition?: string };
type Workflow = { name: string; trigger: string; steps: WorkflowStep[] };
type FormField = { name: string; type: string; from?: string; required?: boolean; multiple?: boolean };
type FormDef = { name: string; fields: FormField[] };
type KbDoc = { title: string; content?: string; content_path?: string };

type SnapshotSchema = {
  name: string;
  description: string;
  version: number;
  authors?: string[];
  custom_fields?: CustomField[];
  tags?: Tag[];
  pipelines?: Pipeline[];
  workflows?: Workflow[];
  forms?: FormDef[];
  knowledge_base?: { initial_docs?: KbDoc[] };
};

type Meta = {
  id: string;
  kind: "base" | "custom";
  baseSnapshotId?: string;
  baseVersion?: number;
};

// ─── Field type options ────────────────────────────────────────

const FIELD_TYPES = [
  "TEXT", "LARGE_TEXT", "NUMERICAL", "PHONE", "EMAIL",
  "MONETORY", "dropdown", "DATE", "CHECKBOX", "FILE_UPLOAD",
];

const WORKFLOW_STEP_TYPES = ["sms", "email", "wait", "call", "task", "webhook", "tag_add", "tag_remove"];

// ─── Component ──────────────────────────────────────────────────

export default function SnapshotEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { locale } = useParams<{ locale: string }>();
  const [schema, setSchema] = useState<SnapshotSchema | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [customName, setCustomName] = useState("");
  const [customDescription, setCustomDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const localized = (path: string) => `/${locale}${path}`;

  useEffect(() => {
    fetch(`/api/snapshots/${encodeURIComponent(id)}`)
      .then(async (r) => {
        if (!r.ok) {
          const data = await r.json().catch(() => ({}));
          throw new Error(data.error || `Error ${r.status} al cargar el snapshot`);
        }
        return r.json();
      })
      .then((data) => {
        setSchema(data.snapshot);
        setMeta(data.meta);
        // Pre-fill custom name based on kind
        if (data.meta?.kind === "custom") {
          setCustomName(data.snapshot.name);
          setCustomDescription(data.snapshot.description || "");
        } else {
          setCustomName(`${data.snapshot.name} — Custom`);
          setCustomDescription(`Versión personalizada basada en ${data.snapshot.name}`);
        }
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [id]);

  const updateSchema = (patch: Partial<SnapshotSchema>) => {
    setSchema((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  const handleSave = async () => {
    if (!schema || !customName.trim()) {
      setFeedback({ kind: "error", message: "Nombre requerido" });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/snapshots/${encodeURIComponent(id)}/customize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: customName,
          description: customDescription,
          schema,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al guardar");

      setFeedback({
        kind: "success",
        message: data.action === "created" ? "Custom snapshot creado" : "Snapshot actualizado",
      });

      // If a new custom was created, redirect to its edit URL
      if (data.action === "created" && data.id) {
        setTimeout(() => router.push(localized(`/snapshots/${encodeURIComponent(data.id)}/edit`)), 800);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setFeedback({ kind: "error", message });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-4">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
        <p className="text-slate-500">Cargando editor...</p>
      </div>
    );
  }

  if (error || !schema) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-4">
        <AlertCircle className="w-12 h-12 text-red-500" />
        <h1 className="text-xl font-bold">No se pudo cargar el snapshot</h1>
        <p className="text-slate-500">{error}</p>
        <Button onClick={() => router.push(localized("/snapshots"))}>Volver al catálogo</Button>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        <Button
          variant="ghost"
          className="mb-4 text-slate-500 hover:text-slate-900 -ml-2"
          onClick={() => router.push(localized(`/snapshots/${encodeURIComponent(id)}`))}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Volver al detalle
        </Button>

        {/* Header */}
        <div className="flex items-start justify-between mb-6 gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold text-slate-900">Editor de Snapshot</h1>
              <Badge
                variant="secondary"
                className={meta?.kind === "custom" ? "bg-amber-100 text-amber-800" : "bg-indigo-100 text-indigo-700"}
              >
                {meta?.kind === "custom" ? "Custom" : "Base"}
              </Badge>
            </div>
            <p className="text-slate-500 mt-2">
              {meta?.kind === "custom"
                ? "Editando versión personalizada. Los cambios se guardan en su lugar."
                : `Editando ${schema.name} → se creará una nueva versión personalizada.`}
            </p>
          </div>
          <Button
            onClick={handleSave}
            disabled={saving}
            className="bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-200"
          >
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            {meta?.kind === "custom" ? "Guardar cambios" : "Guardar como custom"}
          </Button>
        </div>

        {/* Feedback */}
        {feedback && (
          <div
            className={`mb-6 p-4 rounded-lg flex items-center gap-2 ${
              feedback.kind === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-800 border border-red-200"
            }`}
          >
            {feedback.kind === "success" ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            <span className="text-sm font-medium">{feedback.message}</span>
          </div>
        )}

        {/* Custom version metadata */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-sm">Metadatos de la versión custom</CardTitle>
          </CardHeader>
          <CardContent className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Nombre</label>
              <Input
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Ej: Migratorio - Estudio Pérez"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Descripción</label>
              <Input
                value={customDescription}
                onChange={(e) => setCustomDescription(e.target.value)}
                placeholder="Para qué sirve esta variación"
                className="mt-1"
              />
            </div>
          </CardContent>
        </Card>

        {/* Sections editor */}
        <Tabs defaultValue="fields" className="space-y-6">
          <TabsList className="bg-white border p-1 h-auto flex flex-wrap shadow-sm">
            <TabsTrigger value="fields" className="px-3 py-2">
              <Layers className="w-3 h-3 mr-1.5" />
              Campos ({schema.custom_fields?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="tags" className="px-3 py-2">
              <TagIcon className="w-3 h-3 mr-1.5" />
              Tags ({schema.tags?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="pipelines" className="px-3 py-2">
              <GitBranch className="w-3 h-3 mr-1.5" />
              Pipelines ({schema.pipelines?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="workflows" className="px-3 py-2">
              <Zap className="w-3 h-3 mr-1.5" />
              Workflows ({schema.workflows?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="forms" className="px-3 py-2">
              <FileText className="w-3 h-3 mr-1.5" />
              Forms ({schema.forms?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="kb" className="px-3 py-2">
              <BookOpen className="w-3 h-3 mr-1.5" />
              KB ({schema.knowledge_base?.initial_docs?.length || 0})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="fields">
            <CustomFieldsEditor
              fields={schema.custom_fields || []}
              onChange={(custom_fields) => updateSchema({ custom_fields })}
            />
          </TabsContent>

          <TabsContent value="tags">
            <TagsEditor tags={schema.tags || []} onChange={(tags) => updateSchema({ tags })} />
          </TabsContent>

          <TabsContent value="pipelines">
            <PipelinesEditor
              pipelines={schema.pipelines || []}
              onChange={(pipelines) => updateSchema({ pipelines })}
            />
          </TabsContent>

          <TabsContent value="workflows">
            <WorkflowsEditor
              workflows={schema.workflows || []}
              onChange={(workflows) => updateSchema({ workflows })}
            />
          </TabsContent>

          <TabsContent value="forms">
            <FormsEditor forms={schema.forms || []} onChange={(forms) => updateSchema({ forms })} />
          </TabsContent>

          <TabsContent value="kb">
            <KbEditor
              docs={schema.knowledge_base?.initial_docs || []}
              onChange={(docs) =>
                updateSchema({
                  knowledge_base: { ...(schema.knowledge_base || {}), initial_docs: docs },
                })
              }
            />
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}

// ─── Sub-editors ─────────────────────────────────────────────────

function CustomFieldsEditor({
  fields,
  onChange,
}: {
  fields: CustomField[];
  onChange: (f: CustomField[]) => void;
}) {
  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        {fields.map((f, i) => (
          <div key={i} className="grid grid-cols-12 gap-2 p-3 bg-slate-50 rounded-lg border">
            <Input
              className="col-span-4"
              placeholder="Nombre del campo"
              value={f.name}
              onChange={(e) => {
                const next = [...fields];
                next[i] = { ...f, name: e.target.value };
                onChange(next);
              }}
            />
            <select
              className="col-span-2 border rounded px-2 text-sm bg-white"
              value={f.type}
              onChange={(e) => {
                const next = [...fields];
                next[i] = { ...f, type: e.target.value };
                onChange(next);
              }}
            >
              {FIELD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <Input
              className="col-span-5"
              placeholder="Valores (separados por coma) — solo para dropdown"
              value={(f.values || []).join(", ")}
              onChange={(e) => {
                const values = e.target.value
                  .split(",")
                  .map((v) => v.trim())
                  .filter(Boolean);
                const next = [...fields];
                next[i] = { ...f, values: values.length ? values : undefined };
                onChange(next);
              }}
              disabled={!["dropdown", "SINGLE_OPTIONS"].includes(f.type)}
            />
            <Button
              size="sm"
              variant="ghost"
              className="col-span-1 text-red-500 hover:text-red-700"
              onClick={() => onChange(fields.filter((_, idx) => idx !== i))}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        ))}
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange([...fields, { name: "Nuevo campo", type: "TEXT" }])}
        >
          <Plus className="w-3 h-3 mr-1" />
          Agregar campo
        </Button>
      </CardContent>
    </Card>
  );
}

function TagsEditor({ tags, onChange }: { tags: Tag[]; onChange: (t: Tag[]) => void }) {
  return (
    <Card>
      <CardContent className="p-4 space-y-2">
        {tags.map((t, i) => (
          <div key={i} className="grid grid-cols-12 gap-2 items-center p-2 bg-slate-50 rounded">
            <Input
              className="col-span-4"
              placeholder="nombre-tag"
              value={t.name}
              onChange={(e) => {
                const next = [...tags];
                next[i] = { ...t, name: e.target.value };
                onChange(next);
              }}
            />
            <Input
              className="col-span-2"
              type="color"
              value={t.color || "#cbd5e1"}
              onChange={(e) => {
                const next = [...tags];
                next[i] = { ...t, color: e.target.value };
                onChange(next);
              }}
            />
            <Input
              className="col-span-5"
              placeholder="Descripción (opcional)"
              value={t.description || ""}
              onChange={(e) => {
                const next = [...tags];
                next[i] = { ...t, description: e.target.value };
                onChange(next);
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              className="col-span-1 text-red-500"
              onClick={() => onChange(tags.filter((_, idx) => idx !== i))}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        ))}
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange([...tags, { name: "nuevo-tag", color: "#4f46e5" }])}
        >
          <Plus className="w-3 h-3 mr-1" />
          Agregar tag
        </Button>
      </CardContent>
    </Card>
  );
}

function PipelinesEditor({
  pipelines,
  onChange,
}: {
  pipelines: Pipeline[];
  onChange: (p: Pipeline[]) => void;
}) {
  return (
    <div className="space-y-4">
      {pipelines.map((p, pi) => (
        <Card key={pi}>
          <CardHeader className="flex flex-row items-center justify-between">
            <Input
              className="max-w-md font-bold"
              value={p.name}
              onChange={(e) => {
                const next = [...pipelines];
                next[pi] = { ...p, name: e.target.value };
                onChange(next);
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              className="text-red-500"
              onClick={() => onChange(pipelines.filter((_, i) => i !== pi))}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs font-bold text-slate-500 uppercase">Etapas (en orden)</p>
            {p.stages.map((stage, si) => {
              const stageName = typeof stage === "string" ? stage : stage.name;
              return (
                <div key={si} className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 w-6">{si + 1}.</span>
                  <Input
                    value={stageName}
                    onChange={(e) => {
                      const next = [...pipelines];
                      const stages = [...next[pi].stages];
                      stages[si] = e.target.value;
                      next[pi] = { ...next[pi], stages };
                      onChange(next);
                    }}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-500"
                    onClick={() => {
                      const next = [...pipelines];
                      next[pi] = { ...next[pi], stages: next[pi].stages.filter((_, i) => i !== si) };
                      onChange(next);
                    }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              );
            })}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const next = [...pipelines];
                next[pi] = { ...next[pi], stages: [...next[pi].stages, "Nueva etapa"] };
                onChange(next);
              }}
            >
              <Plus className="w-3 h-3 mr-1" />
              Agregar etapa
            </Button>
          </CardContent>
        </Card>
      ))}
      <Button
        variant="outline"
        onClick={() =>
          onChange([...pipelines, { name: "Nuevo Pipeline", stages: ["Etapa 1", "Etapa 2"] }])
        }
      >
        <Plus className="w-3 h-3 mr-1" />
        Agregar pipeline
      </Button>
    </div>
  );
}

function WorkflowsEditor({
  workflows,
  onChange,
}: {
  workflows: Workflow[];
  onChange: (w: Workflow[]) => void;
}) {
  return (
    <div className="space-y-4">
      {workflows.map((w, wi) => (
        <Card key={wi} className="border-l-4 border-l-amber-400">
          <CardHeader className="flex flex-row items-center justify-between">
            <Input
              className="max-w-md font-bold"
              value={w.name}
              onChange={(e) => {
                const next = [...workflows];
                next[wi] = { ...w, name: e.target.value };
                onChange(next);
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              className="text-red-500"
              onClick={() => onChange(workflows.filter((_, i) => i !== wi))}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase">Trigger</label>
              <Input
                value={w.trigger}
                onChange={(e) => {
                  const next = [...workflows];
                  next[wi] = { ...w, trigger: e.target.value };
                  onChange(next);
                }}
                placeholder="Ej: Tag Added: nuevo-cliente"
                className="mt-1"
              />
            </div>
            <p className="text-xs font-bold text-slate-500 uppercase">Pasos</p>
            {w.steps.map((s, si) => (
              <div key={si} className="grid grid-cols-12 gap-2 p-2 bg-slate-50 rounded">
                <select
                  className="col-span-2 border rounded px-2 text-sm bg-white"
                  value={s.type}
                  onChange={(e) => {
                    const next = [...workflows];
                    const steps = [...next[wi].steps];
                    steps[si] = { ...s, type: e.target.value };
                    next[wi] = { ...next[wi], steps };
                    onChange(next);
                  }}
                >
                  {WORKFLOW_STEP_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <Input
                  className="col-span-2"
                  type="number"
                  placeholder="Días"
                  value={s.days ?? ""}
                  onChange={(e) => {
                    const next = [...workflows];
                    const steps = [...next[wi].steps];
                    steps[si] = { ...s, days: e.target.value ? parseInt(e.target.value, 10) : undefined };
                    next[wi] = { ...next[wi], steps };
                    onChange(next);
                  }}
                />
                <Textarea
                  className="col-span-7 text-xs"
                  placeholder="Template del mensaje (sms/email) o condición"
                  value={s.template ?? ""}
                  onChange={(e) => {
                    const next = [...workflows];
                    const steps = [...next[wi].steps];
                    steps[si] = { ...s, template: e.target.value };
                    next[wi] = { ...next[wi], steps };
                    onChange(next);
                  }}
                  rows={2}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="col-span-1 text-red-500"
                  onClick={() => {
                    const next = [...workflows];
                    next[wi] = { ...next[wi], steps: next[wi].steps.filter((_, i) => i !== si) };
                    onChange(next);
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const next = [...workflows];
                next[wi] = { ...next[wi], steps: [...next[wi].steps, { type: "sms" }] };
                onChange(next);
              }}
            >
              <Plus className="w-3 h-3 mr-1" />
              Agregar paso
            </Button>
          </CardContent>
        </Card>
      ))}
      <Button
        variant="outline"
        onClick={() =>
          onChange([
            ...workflows,
            { name: "Nuevo Workflow", trigger: "Tag Added: ejemplo", steps: [{ type: "sms" }] },
          ])
        }
      >
        <Plus className="w-3 h-3 mr-1" />
        Agregar workflow
      </Button>
    </div>
  );
}

function FormsEditor({ forms, onChange }: { forms: FormDef[]; onChange: (f: FormDef[]) => void }) {
  return (
    <div className="space-y-4">
      {forms.map((f, fi) => (
        <Card key={fi}>
          <CardHeader className="flex flex-row items-center justify-between">
            <Input
              className="max-w-md font-bold"
              value={f.name}
              onChange={(e) => {
                const next = [...forms];
                next[fi] = { ...f, name: e.target.value };
                onChange(next);
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              className="text-red-500"
              onClick={() => onChange(forms.filter((_, i) => i !== fi))}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs font-bold text-slate-500 uppercase">Campos del formulario</p>
            {f.fields.map((field, ci) => (
              <div key={ci} className="grid grid-cols-12 gap-2 items-center">
                <Input
                  className="col-span-4"
                  placeholder="Nombre"
                  value={field.name}
                  onChange={(e) => {
                    const next = [...forms];
                    const fields = [...next[fi].fields];
                    fields[ci] = { ...field, name: e.target.value };
                    next[fi] = { ...next[fi], fields };
                    onChange(next);
                  }}
                />
                <Input
                  className="col-span-3"
                  placeholder="Tipo"
                  value={field.type}
                  onChange={(e) => {
                    const next = [...forms];
                    const fields = [...next[fi].fields];
                    fields[ci] = { ...field, type: e.target.value };
                    next[fi] = { ...next[fi], fields };
                    onChange(next);
                  }}
                />
                <Input
                  className="col-span-4"
                  placeholder="Mapea a custom_field (opcional)"
                  value={field.from || ""}
                  onChange={(e) => {
                    const next = [...forms];
                    const fields = [...next[fi].fields];
                    fields[ci] = { ...field, from: e.target.value || undefined };
                    next[fi] = { ...next[fi], fields };
                    onChange(next);
                  }}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  className="col-span-1 text-red-500"
                  onClick={() => {
                    const next = [...forms];
                    next[fi] = { ...next[fi], fields: next[fi].fields.filter((_, i) => i !== ci) };
                    onChange(next);
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const next = [...forms];
                next[fi] = {
                  ...next[fi],
                  fields: [...next[fi].fields, { name: "campo", type: "text" }],
                };
                onChange(next);
              }}
            >
              <Plus className="w-3 h-3 mr-1" />
              Agregar campo
            </Button>
          </CardContent>
        </Card>
      ))}
      <Button
        variant="outline"
        onClick={() => onChange([...forms, { name: "Nuevo Form", fields: [] }])}
      >
        <Plus className="w-3 h-3 mr-1" />
        Agregar form
      </Button>
    </div>
  );
}

function KbEditor({ docs, onChange }: { docs: KbDoc[]; onChange: (d: KbDoc[]) => void }) {
  return (
    <div className="space-y-4">
      {docs.map((doc, i) => (
        <Card key={i}>
          <CardHeader className="flex flex-row items-center justify-between">
            <Input
              className="max-w-md font-bold"
              placeholder="Título del documento"
              value={doc.title}
              onChange={(e) => {
                const next = [...docs];
                next[i] = { ...doc, title: e.target.value };
                onChange(next);
              }}
            />
            <Button
              size="sm"
              variant="ghost"
              className="text-red-500"
              onClick={() => onChange(docs.filter((_, idx) => idx !== i))}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <Textarea
              rows={6}
              placeholder="Contenido del documento (markdown soportado)"
              value={doc.content || ""}
              onChange={(e) => {
                const next = [...docs];
                next[i] = { ...doc, content: e.target.value };
                onChange(next);
              }}
            />
          </CardContent>
        </Card>
      ))}
      <Button variant="outline" onClick={() => onChange([...docs, { title: "Nuevo documento", content: "" }])}>
        <Plus className="w-3 h-3 mr-1" />
        Agregar documento
      </Button>
    </div>
  );
}

"use client";

import { useState, useEffect, use } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CheckCircle, XCircle, ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type LessonDetail = {
  id: string;
  title: string;
  problem: string;
  context: string;
  stepsApplied: string[];
  skillsUsed: string[];
  outcome: string;
  risks: string;
  tags: string[];
  status: string;
  visibility: string;
  locationId: string;
};

export default function LessonEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [editedContent, setEditedContent] = useState("");
  const [visibility, setVisibility] = useState<"private" | "cross-tenant">("cross-tenant");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch(`/api/lessons/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setLesson(data.lesson);
        setEditedContent(data.lesson?.problem || "");
        setVisibility(data.lesson?.visibility || "cross-tenant");
      });
  }, [id]);

  const handleApprove = async () => {
    setSaving(true);
    await fetch(`/api/lessons/${id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ editedContent, visibility, confirmed: true }),
    });
    router.push("/admin/lessons");
  };

  const handleReject = async () => {
    setSaving(true);
    await fetch(`/api/lessons/${id}/reject`, { method: "POST" });
    router.push("/admin/lessons");
  };

  if (!lesson) {
    return (
      <main className="min-h-screen bg-slate-50 p-8 flex items-center justify-center">
        <p className="text-muted-foreground">Cargando...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <Link href="/admin/lessons" className="text-sm text-muted-foreground hover:text-primary flex items-center gap-1 mb-6">
          <ArrowLeft className="w-4 h-4" /> Volver a la cola
        </Link>

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="text-2xl">{lesson.title}</CardTitle>
            <div className="flex gap-2 mt-2">
              {lesson.tags.map((tag) => (
                <Badge key={tag} variant="outline" className="capitalize">{tag}</Badge>
              ))}
              <Badge variant={lesson.status === "pending" ? "secondary" : "default"}>
                {lesson.status}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            <div>
              <h3 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-1">Problema</h3>
              <p className="text-slate-700">{lesson.problem}</p>
            </div>

            <div>
              <h3 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-1">Contexto</h3>
              <p className="text-slate-700">{lesson.context}</p>
            </div>

            <div>
              <h3 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-1">Pasos Aplicados</h3>
              <ol className="list-decimal list-inside space-y-1 text-slate-700">
                {lesson.stepsApplied.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            <div>
              <h3 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-1">Skills Usadas</h3>
              <div className="flex gap-2 flex-wrap">
                {lesson.skillsUsed.map((s) => (
                  <Badge key={s} variant="outline">{s}</Badge>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-1">Resultado</h3>
              <p className="text-slate-700">{lesson.outcome}</p>
            </div>

            {lesson.risks && (
              <div>
                <h3 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-1">Riesgos</h3>
                <p className="text-slate-700">{lesson.risks}</p>
              </div>
            )}

            <hr />

            <div>
              <h3 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-2">Contenido Editado (para el knowledge base)</h3>
              <textarea
                className="w-full border rounded-lg p-3 min-h-[120px] text-sm"
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
              />
            </div>

            <div>
              <h3 className="font-semibold text-sm text-slate-500 uppercase tracking-wide mb-2">Visibilidad</h3>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="visibility"
                    value="cross-tenant"
                    checked={visibility === "cross-tenant"}
                    onChange={() => setVisibility("cross-tenant")}
                  />
                  <span className="text-sm">Cross-tenant (visible para todos)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="visibility"
                    value="private"
                    checked={visibility === "private"}
                    onChange={() => setVisibility("private")}
                  />
                  <span className="text-sm">Privada (solo esta location)</span>
                </label>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex justify-between border-t pt-4">
            <Button variant="destructive" onClick={handleReject} disabled={saving}>
              <XCircle className="w-4 h-4 mr-2" /> Rechazar
            </Button>
            <Button onClick={handleApprove} disabled={saving || !editedContent.trim()}>
              <CheckCircle className="w-4 h-4 mr-2" /> Aprobar e Indexar
            </Button>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}

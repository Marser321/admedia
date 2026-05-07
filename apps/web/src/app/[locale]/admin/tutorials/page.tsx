"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  Save, 
  ArrowLeft, 
  Image as ImageIcon, 
  ChevronRight, 
  Settings, 
  CheckCircle2,
  AlertCircle,
  Loader2,
  LayoutDashboard
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

type Step = {
  image: string;
  caption: string;
};

type Tutorial = {
  id: string;
  title: string;
  description: string;
  steps: Step[];
};

type Category = {
  id: string;
  label: string;
  tutorials: Tutorial[];
};

type Manifest = {
  version: number;
  updatedAt: string;
  categories: Category[];
};

export default function AdminTutorialsPage() {
  const router = useRouter();
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/tutorials")
      .then((res) => {
        if (res.status === 403) {
          router.push("/403");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data) setManifest(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  const handleCaptionChange = (catIdx: number, tutIdx: number, stepIdx: number, newCaption: string) => {
    if (!manifest) return;
    const newManifest = { ...manifest };
    newManifest.categories[catIdx].tutorials[tutIdx].steps[stepIdx].caption = newCaption;
    setManifest(newManifest);
  };

  const handleSave = async () => {
    if (!manifest) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/tutorials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(manifest),
      });
      if (res.ok) {
        toast.success("Manifest actualizado correctamente");
      } else {
        toast.error("Error al guardar los cambios");
      }
    } catch (error) {
      toast.error("Error de red");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-[#f8fafc] gap-4">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
        <p className="text-sm font-black uppercase tracking-widest text-slate-400">Cargando Gestor de Tutoriales...</p>
      </div>
    );
  }

  if (!manifest) return null;

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col">
      {/* Header Premium */}
      <header className="p-8 border-b bg-white/80 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => router.push("/admin")}
              className="rounded-xl hover:bg-slate-100"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2 text-indigo-600 font-bold text-[10px] uppercase tracking-[0.25em] mb-1">
                <Settings className="w-3.5 h-3.5" />
                Administración
              </div>
              <h1 className="text-3xl font-black text-slate-950 tracking-tight">
                Mapeo Visual <span className="text-indigo-600">Editor</span>
              </h1>
            </div>
          </div>

          <Button 
            onClick={handleSave} 
            disabled={saving}
            className="bg-slate-950 hover:bg-black text-white font-black text-[10px] uppercase tracking-[0.25em] px-8 h-12 rounded-2xl shadow-xl shadow-slate-200 transition-all flex items-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? "Guardando..." : "Guardar Cambios"}
          </Button>
        </div>
      </header>

      <main className="flex-1 p-8">
        <div className="max-w-5xl mx-auto space-y-12">
          {manifest.categories.map((category, catIdx) => (
            <section key={category.id} className="space-y-6">
              <div className="flex items-center gap-4">
                <Badge className="bg-indigo-600 text-white border-none font-black text-[10px] px-3 py-1 uppercase tracking-widest rounded-full">
                  Categoría
                </Badge>
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">{category.label}</h2>
              </div>

              <div className="space-y-8">
                {category.tutorials.map((tutorial, tutIdx) => (
                  <Card key={tutorial.id} className="rounded-[32px] border-slate-200/60 overflow-hidden shadow-sm hover:shadow-md transition-all">
                    <CardHeader className="p-8 bg-slate-50/50 border-b border-slate-100">
                      <CardTitle className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                        <LayoutDashboard className="w-5 h-5 text-indigo-500" />
                        {tutorial.title}
                      </CardTitle>
                      <CardDescription className="font-medium text-slate-500">{tutorial.description}</CardDescription>
                    </CardHeader>
                    <CardContent className="p-8 space-y-8">
                      {tutorial.steps.map((step, stepIdx) => (
                        <div key={stepIdx} className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-8 items-start">
                          <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Paso {stepIdx + 1}</Label>
                            <div className="aspect-video bg-slate-100 rounded-2xl border-2 border-slate-200/50 flex items-center justify-center overflow-hidden relative group">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img 
                                src={step.image} 
                                alt={step.caption} 
                                className="object-cover w-full h-full opacity-80 group-hover:opacity-100 transition-opacity" 
                              />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                <ImageIcon className="text-white w-6 h-6" />
                              </div>
                            </div>
                            <p className="text-[9px] font-mono text-slate-400 truncate">{step.image}</p>
                          </div>
                          
                          <div className="space-y-4">
                            <Label htmlFor={`caption-${catIdx}-${tutIdx}-${stepIdx}`} className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                              Descripción del Paso
                            </Label>
                            <div className="relative">
                              <Input
                                id={`caption-${catIdx}-${tutIdx}-${stepIdx}`}
                                value={step.caption}
                                onChange={(e) => handleCaptionChange(catIdx, tutIdx, stepIdx, e.target.value)}
                                className="h-14 rounded-2xl border-slate-200 focus:ring-indigo-500 focus:border-indigo-500 font-medium text-slate-700 pl-12 shadow-sm"
                                placeholder="Escribe la instrucción para el usuario..."
                              />
                              <ChevronRight className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-indigo-300" />
                            </div>
                            {step.caption.includes("[Captura placeholder]") && (
                              <div className="flex items-center gap-2 text-amber-600 bg-amber-50 px-4 py-2 rounded-xl border border-amber-100">
                                <AlertCircle className="w-4 h-4" />
                                <span className="text-[11px] font-black uppercase tracking-wider">Requiere Imagen Real</span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>

      <footer className="p-8 bg-white border-t mt-12">
        <div className="max-w-5xl mx-auto flex items-center justify-between text-slate-400">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            Ultima actualización: {new Date(manifest.updatedAt).toLocaleString()}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-widest">
            v{manifest.version}.0
          </div>
        </div>
      </footer>
    </div>
  );
}

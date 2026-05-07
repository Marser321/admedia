"use client";

import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BookOpen, CheckCircle, XCircle, Clock, ChevronRight } from "lucide-react";
import Link from "next/link";

type LessonCandidate = {
  id: string;
  title: string;
  problem: string;
  tags: string[];
  status: string;
  createdAt: string;
  locationId: string;
};

export default function LessonsPage() {
  const [lessons, setLessons] = useState<LessonCandidate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/lessons/list")
      .then((r) => r.json())
      .then((data) => {
        setLessons(data.lessons || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const statusIcon = (status: string) => {
    switch (status) {
      case "approved": return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "rejected": return <XCircle className="w-4 h-4 text-red-500" />;
      default: return <Clock className="w-4 h-4 text-amber-500" />;
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case "approved": return "bg-green-100 text-green-800";
      case "rejected": return "bg-red-100 text-red-800";
      default: return "bg-amber-100 text-amber-800";
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center gap-3">
            <BookOpen className="w-8 h-8 text-primary" />
            Cola de Lecciones
          </h1>
          <p className="text-slate-500 mt-1">
            Lecciones extraídas de casos cerrados. Aprobá, editá o descartá.
          </p>
        </div>

        {loading ? (
          <Card className="bg-muted/50">
            <CardContent className="py-12 text-center text-muted-foreground">
              Cargando...
            </CardContent>
          </Card>
        ) : lessons.length === 0 ? (
          <Card className="bg-muted/50 border-dashed">
            <CardContent className="py-12 text-center text-muted-foreground">
              <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p>No hay lecciones pendientes.</p>
              <p className="text-sm">Cerrá un caso desde /cases para generar la primera.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {lessons.map((lesson) => (
              <Link href={`/admin/lessons/${lesson.id}`} key={lesson.id}>
                <Card className="hover:shadow-md transition-shadow cursor-pointer border-l-4 border-l-primary/30">
                  <CardHeader className="p-4">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <CardTitle className="text-lg flex items-center gap-2">
                          {statusIcon(lesson.status)}
                          {lesson.title}
                        </CardTitle>
                        <CardDescription className="mt-1 line-clamp-2">
                          {lesson.problem}
                        </CardDescription>
                        <div className="flex gap-2 mt-2 flex-wrap">
                          {lesson.tags.map((tag) => (
                            <Badge key={tag} variant="outline" className="text-xs capitalize">
                              {tag}
                            </Badge>
                          ))}
                          <Badge className={statusColor(lesson.status)}>
                            {lesson.status}
                          </Badge>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-1" />
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

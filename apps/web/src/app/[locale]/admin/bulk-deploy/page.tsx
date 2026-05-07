"use client";

import { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  LayoutTemplate, 
  Users, 
  Zap, 
  Loader2, 
  CheckCircle2, 
  AlertCircle,
  Package,
  ArrowRight
} from "lucide-react";
import { cn } from "@/lib/utils";

type SnapshotInfo = {
  id: string;
  name: string;
  kind: string;
};

type LocationInfo = {
  locationId: string;
  name: string;
  email: string;
};

export default function BulkDeployPage() {
  const [snapshots, setSnapshots] = useState<SnapshotInfo[]>([]);
  const [locations, setLocations] = useState<LocationInfo[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [selectedSnapshot, setSelectedSnapshot] = useState<string | null>(null);
  const [selectedLocations, setSelectedLocations] = useState<string[]>([]);
  
  const [deploying, setDeploying] = useState(false);
  const [results, setResults] = useState<Record<string, { status: 'pending' | 'success' | 'error', message?: string }>>({});

  useEffect(() => {
    async function fetchData() {
      try {
        const [snapRes, locRes] = await Promise.all([
          fetch("/api/snapshots/list"),
          fetch("/api/admin/locations") // Necesitamos este endpoint
        ]);
        const snapData = await snapRes.json();
        const locData = await locRes.json();
        
        setSnapshots(snapData.snapshots || []);
        setLocations(locData.locations || []);
      } catch (err) {
        console.error("Error fetching bulk data", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  async function handleBulkDeploy() {
    if (!selectedSnapshot || selectedLocations.length === 0) return;
    
    setDeploying(true);
    const initialResults: typeof results = {};
    selectedLocations.forEach(locId => {
      initialResults[locId] = { status: 'pending' };
    });
    setResults(initialResults);

    // Ejecutar secuencialmente para no saturar la API
    for (const locId of selectedLocations) {
      try {
        const res = await fetch(`/api/snapshots/deploy`, {
          method: "POST",
          body: JSON.stringify({ 
            snapshotId: selectedSnapshot,
            targetLocationId: locId // El API debe soportar targetLocationId para admins
          }),
        });
        const data = await res.json();
        
        setResults(prev => ({
          ...prev,
          [locId]: { 
            status: res.ok ? 'success' : 'error', 
            message: data.message || data.error 
          }
        }));
      } catch (err: any) {
        setResults(prev => ({
          ...prev,
          [locId]: { status: 'error', message: err.message }
        }));
      }
    }
    setDeploying(false);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80vh] gap-4">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
        <p className="text-slate-500 font-medium">Cargando infraestructura de despliegue...</p>
      </div>
    );
  }

  return (
    <main className="p-8 md:p-12 bg-slate-50 min-h-screen">
      <div className="max-w-6xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-black text-slate-950 tracking-tight">Despliegue Masivo (Bulk Deploy)</h1>
          <p className="text-slate-500 font-medium mt-1">Push de snapshots a múltiples sub-cuentas simultáneamente.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {/* Columna 1: Selección de Snapshot */}
          <div className="space-y-4">
            <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
              <Package className="w-3 h-3" />
              1. Seleccionar Snapshot
            </h2>
            <div className="grid gap-3">
              {snapshots.map(snap => (
                <div 
                  key={snap.id}
                  onClick={() => setSelectedSnapshot(snap.id)}
                  className={cn(
                    "p-4 rounded-2xl border transition-all cursor-pointer",
                    selectedSnapshot === snap.id 
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-100" 
                      : "bg-white border-slate-200 text-slate-600 hover:border-indigo-300"
                  )}
                >
                  <p className="text-sm font-black">{snap.name}</p>
                  <p className={cn("text-[10px] uppercase font-bold", selectedSnapshot === snap.id ? "text-indigo-100" : "text-slate-400")}>
                    {snap.kind}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Columna 2: Selección de Locations */}
          <div className="space-y-4 md:col-span-2">
            <h2 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
              <Users className="w-3 h-3" />
              2. Seleccionar Sub-cuentas ({selectedLocations.length})
            </h2>
            <Card className="rounded-[32px] border-slate-200 overflow-hidden shadow-sm">
              <CardContent className="p-0">
                <div className="divide-y divide-slate-100">
                  {locations.map(loc => (
                    <div key={loc.locationId} className="p-4 flex items-center justify-between hover:bg-slate-50/50 transition-colors">
                      <div className="flex items-center gap-4">
                        <Checkbox 
                          id={loc.locationId} 
                          checked={selectedLocations.includes(loc.locationId)}
                          onCheckedChange={(checked) => {
                            if (checked) setSelectedLocations(prev => [...prev, loc.locationId]);
                            else setSelectedLocations(prev => prev.filter(id => id !== loc.locationId));
                          }}
                        />
                        <label htmlFor={loc.locationId} className="cursor-pointer">
                          <p className="text-sm font-bold text-slate-900">{loc.name}</p>
                          <p className="text-xs text-slate-400">{loc.locationId}</p>
                        </label>
                      </div>
                      
                      {results[loc.locationId] && (
                        <div className="flex items-center gap-2">
                          {results[loc.locationId].status === 'pending' && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
                          {results[loc.locationId].status === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                          {results[loc.locationId].status === 'error' && <AlertCircle className="w-4 h-4 text-red-500" />}
                          <span className={cn(
                            "text-[10px] font-bold uppercase",
                            results[loc.locationId].status === 'success' ? "text-emerald-600" : "text-red-600"
                          )}>
                            {results[loc.locationId].message || results[loc.locationId].status}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
              <CardFooter className="bg-slate-50/50 p-6 flex justify-between items-center border-t border-slate-100">
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-[10px] font-black uppercase text-slate-400"
                  onClick={() => setSelectedLocations(locations.map(l => l.locationId))}
                >
                  Seleccionar Todo
                </Button>
                <Button
                  onClick={handleBulkDeploy}
                  disabled={!selectedSnapshot || selectedLocations.length === 0 || deploying}
                  className="bg-slate-950 hover:bg-black text-white font-black text-[10px] uppercase tracking-[0.25em] px-8 h-11 rounded-xl shadow-xl shadow-slate-200"
                >
                  {deploying ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                      Procesando...
                    </>
                  ) : (
                    <>
                      <Zap className="w-3.5 h-3.5 mr-2" />
                      Ejecutar Push Masivo
                    </>
                  )}
                </Button>
              </CardFooter>
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}

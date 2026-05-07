"use client";

import { useEffect, useState } from "react";
import { 
  ShieldCheck, 
  Lock, 
  AlertCircle,
  User,
  Globe,
  Clock,
  Key,
  RefreshCcw
} from "lucide-react";

interface SecurityEvent {
  id: string;
  type: string;
  userId: string | null;
  userEmail: string | null;
  locationId: string | null;
  ip: string | null;
  metadata: string | null;
  createdAt: string;
}

export default function SecurityAuditPage() {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const res = await fetch("/api/admin/security");
      const data = await res.json();
      setEvents(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const getEventColor = (type: string) => {
    if (type.includes("fail") || type.includes("denied") || type.includes("revoked")) return "text-red-400 bg-red-400/10 border-red-400/20";
    if (type.includes("success") || type.includes("grant")) return "text-green-400 bg-green-400/10 border-green-400/20";
    return "text-blue-400 bg-blue-400/10 border-blue-400/20";
  };

  if (loading) return <div className="p-8 text-white/50">Cargando bitácora de seguridad...</div>;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <header className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2 flex items-center gap-2">
            <ShieldCheck className="w-8 h-8 text-rose-500" />
            Auditoría de Seguridad
          </h1>
          <p className="text-white/60">
            Registro cronológico de eventos sensibles y accesos al sistema.
          </p>
        </div>
        <div className="text-right text-xs text-white/40 font-mono">
          PHASE 23 · SECURITY_HARDENING
        </div>
      </header>

      <div className="bg-zinc-900 rounded-2xl border border-white/10 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/5 border-b border-white/10">
                <th className="p-4 text-[10px] font-bold text-white/40 uppercase tracking-widest">Evento</th>
                <th className="p-4 text-[10px] font-bold text-white/40 uppercase tracking-widest">Usuario / Location</th>
                <th className="p-4 text-[10px] font-bold text-white/40 uppercase tracking-widest">Detalles</th>
                <th className="p-4 text-[10px] font-bold text-white/40 uppercase tracking-widest text-right">Fecha</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {events.map((event) => (
                <tr key={event.id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="p-4">
                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-bold uppercase tracking-wider ${getEventColor(event.type)}`}>
                      {event.type.includes("fail") || event.type.includes("denied") ? (
                        <AlertCircle className="w-3 h-3" />
                      ) : event.type.includes("refresh") ? (
                        <RefreshCcw className="w-3 h-3" />
                      ) : (
                        <Lock className="w-3 h-3" />
                      )}
                      {event.type.replace("_", " ")}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-1.5 text-sm text-white font-medium">
                        <User className="w-3.5 h-3.5 text-white/30" />
                        {event.userEmail || "Sistema / Externo"}
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px] text-white/40 font-mono">
                        <Globe className="w-3 h-3" />
                        {event.locationId || "Global"}
                      </div>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col gap-1">
                      {event.ip && (
                        <div className="text-[10px] text-white/50 font-mono">IP: {event.ip}</div>
                      )}
                      {event.metadata && (
                        <div className="text-[10px] text-indigo-400/80 font-mono max-w-xs truncate">
                          META: {event.metadata}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex flex-col items-end gap-1">
                      <div className="text-xs text-white font-mono">
                        {new Date(event.createdAt).toLocaleTimeString()}
                      </div>
                      <div className="text-[10px] text-white/30">
                        {new Date(event.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {events.length === 0 && (
            <div className="p-20 text-center text-white/20 italic">
              No hay eventos registrados en la bitácora.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


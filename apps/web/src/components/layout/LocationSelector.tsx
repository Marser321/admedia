"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Building2, Check, ChevronsUpDown, Globe, RefreshCw, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppState } from "@/context/AppStateContext";
import { Input } from "@/components/ui/input";

const locations = [
  { value: "jVN1Fj8v5EwqM4THt1ND", label: "MMSME", industry: "Marketing" },
  { value: "loc_gym_01", label: "Iron Fitness Gym", industry: "Health" },
  { value: "loc_re_02", label: "Luxury Real Estate Miami", industry: "Inmobiliaria" },
  { value: "loc_mig_03", label: "Tramites USA Express", industry: "Legal" },
  { value: "all", label: "Global View", industry: "Agencia" },
];

export function LocationSelector() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { locationId, setLocationId } = useAppState();
  const ref = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedLoc = locations.find((l) => l.value === locationId) || locations[0];
  const filteredLocations = locations.filter(
    (location) =>
      location.label.toLowerCase().includes(search.toLowerCase()) ||
      location.industry.toLowerCase().includes(search.toLowerCase()),
  );

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}
        className="w-[280px] flex items-center justify-between bg-white border border-slate-200 hover:border-indigo-300 hover:bg-slate-50 transition-gpu h-11 px-4 rounded-2xl text-left group dark:bg-slate-900 dark:border-slate-800 dark:hover:bg-slate-800"
      >
        <div className="flex items-center gap-3 truncate">
          <div className="bg-indigo-600/10 p-1.5 rounded-xl group-hover:scale-110 transition-transform">
            <Building2 className="w-4 h-4 text-indigo-600" aria-hidden="true" />
          </div>
          <div className="flex flex-col truncate">
            <span className="truncate text-xs font-bold text-slate-900 uppercase tracking-tight dark:text-slate-100">
              {selectedLoc.label}
            </span>
            <span className="text-[9px] text-slate-500 font-medium uppercase tracking-widest leading-none">
              {selectedLoc.industry}
            </span>
          </div>
        </div>
        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-40 group-hover:opacity-100 transition-opacity" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute top-full left-0 mt-3 w-[280px] bg-white border border-slate-200 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] z-[100] overflow-hidden animate-in fade-in zoom-in-95 duration-200 dark:bg-slate-950 dark:border-slate-800">
          <div className="p-3 bg-slate-50/50 border-b border-slate-100 dark:bg-slate-900/70 dark:border-slate-800">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <Input
                autoFocus
                aria-label="Buscar locacion"
                placeholder="Buscar locacion..."
                className="h-9 pl-9 bg-white border-slate-200 text-xs rounded-xl focus-visible:ring-indigo-500/20 dark:bg-slate-950 dark:border-slate-800"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setOpen(false);
                }}
              />
            </div>
          </div>

          <div className="p-2">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] px-3 py-2">
              Locaciones disponibles
            </p>
            <div id={listboxId} role="listbox" aria-label="Locaciones disponibles" className="max-h-[300px] overflow-y-auto custom-scrollbar space-y-0.5">
              {filteredLocations.map((location) => (
                <button
                  type="button"
                  key={location.value}
                  role="option"
                  aria-selected={locationId === location.value}
                  onClick={() => {
                    setLocationId(location.value);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={cn(
                    "w-full flex items-center justify-between py-2.5 px-3 rounded-xl cursor-pointer transition-gpu text-left",
                    locationId === location.value
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-200"
                      : "hover:bg-slate-50 text-slate-600 dark:text-slate-300 dark:hover:bg-slate-900",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center transition-gpu",
                        locationId === location.value ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300",
                      )}
                    >
                      <Globe className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-bold tracking-tight">{location.label}</span>
                      <span className="text-[10px] opacity-70">{location.industry}</span>
                    </div>
                  </div>
                  {locationId === location.value && (
                    <div className="bg-indigo-600 rounded-full p-0.5">
                      <Check className="h-3 w-3 text-white" aria-hidden="true" />
                    </div>
                  )}
                </button>
              ))}

              {filteredLocations.length === 0 && (
                <div className="py-8 text-center text-slate-400">
                  <p className="text-xs italic">No se encontraron resultados</p>
                </div>
              )}
            </div>
          </div>

          <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-center dark:bg-slate-900 dark:border-slate-800">
            <button type="button" className="text-[10px] font-bold text-indigo-600 hover:text-indigo-700 uppercase tracking-widest flex items-center gap-1.5 dark:text-indigo-300">
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              Sincronizar con GHL
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

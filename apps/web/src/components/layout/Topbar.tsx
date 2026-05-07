"use client";

import { useEffect, useState } from "react";
import { GraduationCap, Moon, Sun, Terminal, User } from "lucide-react";
import { useTheme } from "next-themes";
import { LocationSelector } from "./LocationSelector";
import { useAppState } from "@/context/AppStateContext";
import { cn } from "@/lib/utils";

export function Topbar() {
  const { isTutorMode, setTutorMode, viewMode, setViewMode } = useAppState();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const isDark = mounted && resolvedTheme === "dark";
  const themeLabel = mounted ? (isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro") : "Cambiar tema";

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <header className="bg-white border-b border-slate-200/60 h-16 px-8 flex items-center justify-between sticky top-0 z-50 shadow-sm dark:bg-slate-950 dark:border-slate-800">
      <div className="flex items-center gap-6">
        <LocationSelector />
        <div className="hidden md:flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">
          <div className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600" />
          Sincronizacion en tiempo real
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div
          className="flex items-center bg-slate-100/80 p-1 rounded-2xl border border-slate-200/50 shadow-inner dark:bg-slate-900 dark:border-slate-800"
          aria-label="Selector de perspectiva"
        >
          <button
            type="button"
            aria-pressed={viewMode === "user"}
            onClick={() => setViewMode("user")}
            className={cn(
              "flex items-center gap-2 px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-gpu-200",
              viewMode === "user"
                ? "bg-white text-indigo-600 shadow-md ring-1 ring-black/5 dark:bg-slate-800 dark:text-indigo-300"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200",
            )}
          >
            <User className="w-3 h-3" aria-hidden="true" />
            Usuario
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "dev"}
            onClick={() => setViewMode("dev")}
            className={cn(
              "flex items-center gap-2 px-4 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-gpu-200",
              viewMode === "dev"
                ? "bg-slate-900 text-white shadow-xl shadow-slate-200 dark:bg-white dark:text-slate-950 dark:shadow-none"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200",
            )}
          >
            <Terminal className="w-3 h-3" aria-hidden="true" />
            Dev
          </button>
        </div>

        <button
          type="button"
          aria-label={themeLabel}
          aria-pressed={mounted ? isDark : undefined}
          onClick={() => setTheme(isDark ? "light" : "dark")}
          className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-gpu dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:text-white"
        >
          {isDark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800" />

        <div
          className={cn(
            "flex items-center gap-3 px-4 py-2 rounded-2xl border transition-gpu-200",
            isTutorMode
              ? "bg-indigo-600/5 border-indigo-200 shadow-[0_0_20px_rgba(99,102,241,0.05)] dark:border-indigo-900/70"
              : "bg-slate-50 border-slate-200 dark:bg-slate-900 dark:border-slate-800",
          )}
        >
          <div
            className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center transition-gpu-200",
              isTutorMode ? "bg-indigo-600 text-white shadow-lg" : "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-300",
            )}
            aria-hidden="true"
          >
            <GraduationCap className="w-4 h-4" />
          </div>

          <div className="flex flex-col">
            <label
              htmlFor="tutor-mode"
              className={cn(
                "text-[10px] font-black cursor-pointer select-none uppercase tracking-[0.15em] leading-none mb-1",
                isTutorMode ? "text-indigo-900 dark:text-indigo-200" : "text-slate-600 dark:text-slate-300",
              )}
            >
              Modo Tutor
            </label>
            <span id="tutor-mode-description" className="text-[9px] text-slate-400 font-medium leading-none">
              Pedagogia agentica
            </span>
          </div>

          <label className="relative inline-flex items-center cursor-pointer ml-1">
            <input
              id="tutor-mode"
              type="checkbox"
              className="sr-only peer"
              aria-describedby="tutor-mode-description"
              checked={isTutorMode}
              onChange={(e) => setTutorMode(e.target.checked)}
            />
            <span className="w-8 h-4.5 bg-slate-200 peer-focus:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-indigo-600 dark:bg-slate-700" />
          </label>
        </div>
      </div>
    </header>
  );
}

"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

type AppState = {
  locationId: string;
  setLocationId: (id: string) => void;
  isTutorMode: boolean;
  setTutorMode: (enabled: boolean) => void;
  viewMode: "user" | "dev";
  setViewMode: (mode: "user" | "dev") => void;
  marketingLevel: "beginner" | "intermediate" | "expert";
  setMarketingLevel: (level: "beginner" | "intermediate" | "expert") => void;
  isHydrated: boolean;
};

const AppStateContext = createContext<AppState | undefined>(undefined);

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [locationId, setLocationId] = useState<string>("all");
  const [isTutorMode, setTutorMode] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"user" | "dev">("user");
  const [marketingLevel, setMarketingLevel] = useState<"beginner" | "intermediate" | "expert">("beginner");
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate from localStorage only after mount (avoids SSR mismatch)
  useEffect(() => {
    try {
      const savedLoc = localStorage.getItem("ghl_location_id");
      if (savedLoc) setLocationId(savedLoc);
      
      const savedMode = localStorage.getItem("view_mode") as "user" | "dev" | null;
      if (savedMode === "user" || savedMode === "dev") setViewMode(savedMode);

      const savedLevel = localStorage.getItem("marketing_level") as any;
      if (["beginner", "intermediate", "expert"].includes(savedLevel)) {
        setMarketingLevel(savedLevel);
      }
    } catch {
      // localStorage unavailable (SSR fallback)
    }
    setIsHydrated(true);
  }, []);

  const handleSetLocationId = (id: string) => {
    setLocationId(id);
    try { localStorage.setItem("ghl_location_id", id); } catch {}
  };

  const handleSetViewMode = (mode: "user" | "dev") => {
    setViewMode(mode);
    try { localStorage.setItem("view_mode", mode); } catch {}
  };

  const handleSetMarketingLevel = (level: "beginner" | "intermediate" | "expert") => {
    setMarketingLevel(level);
    try { localStorage.setItem("marketing_level", level); } catch {}
  };

  return (
    <AppStateContext.Provider value={{ 
      locationId, 
      setLocationId: handleSetLocationId, 
      isTutorMode, 
      setTutorMode,
      viewMode,
      setViewMode: handleSetViewMode,
      marketingLevel,
      setMarketingLevel: handleSetMarketingLevel,
      isHydrated
    }}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const context = useContext(AppStateContext);
  if (context === undefined) {
    throw new Error("useAppState must be used within an AppStateProvider");
  }
  return context;
}

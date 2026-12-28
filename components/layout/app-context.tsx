"use client";
import { createContext, useContext } from "react";
import type { Role } from "@prisma/client";
import type { Lookups } from "@/lib/lookups";
import { canAccess, canDo, canWrite, type Action, type Module } from "@/lib/rbac";

type Me = { id: string; name: string; email: string; role: Role };
type Ctx = { me: Me; lookups: Lookups };

const AppContext = createContext<Ctx | null>(null);

export function AppProvider({ value, children }: { value: Ctx; children: React.ReactNode }) {
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

export const useLookups = () => useApp().lookups;

export function useMe() {
  const { me } = useApp();
  return {
    ...me,
    can: (a: Action) => canDo(me.role, a),
    access: (m: Module) => canAccess(me.role, m),
    write: (m: Module) => canWrite(me.role, m),
  };
}

import type { Role } from "@prisma/client";

export type Module =
  | "dashboard"
  | "leads"
  | "today"
  | "contacts"
  | "companies"
  | "deals"
  | "tasks"
  | "activities"
  | "proposals"
  | "projects"
  | "invoices"
  | "reports"
  | "team"
  | "settings"
  | "audit"
  | "trash";

export type Action =
  | "assign" // reassign records to other users
  | "delete" // soft delete
  | "restore"
  | "bulk"
  | "import"
  | "export"
  | "manageUsers"
  | "manageSettings"
  | "editTargets"
  | "viewTeam"; // see other people's records

const ACCESS: Record<Role, Module[]> = {
  ADMIN: [
    "dashboard", "leads", "today", "contacts", "companies", "deals", "tasks", "activities",
    "proposals", "projects", "invoices", "reports", "team", "settings", "audit", "trash",
  ],
  SALES_MANAGER: [
    "dashboard", "leads", "today", "contacts", "companies", "deals", "tasks", "activities",
    "proposals", "projects", "invoices", "reports", "team", "trash",
  ],
  SALES_EXECUTIVE: [
    "dashboard", "leads", "today", "contacts", "companies", "deals", "tasks", "activities", "proposals",
  ],
  PROJECT_MANAGER: ["dashboard", "companies", "contacts", "tasks", "activities", "projects", "invoices"],
};

const ACTIONS: Record<Role, Action[]> = {
  ADMIN: ["assign", "delete", "restore", "bulk", "import", "export", "manageUsers", "manageSettings", "editTargets", "viewTeam"],
  SALES_MANAGER: ["assign", "delete", "restore", "bulk", "import", "export", "editTargets", "viewTeam"],
  SALES_EXECUTIVE: ["import", "export"],
  PROJECT_MANAGER: ["viewTeam"],
};

/** Modules where a Project Manager may only read (not create/edit). */
const READ_ONLY: Partial<Record<Role, Module[]>> = {
  PROJECT_MANAGER: ["companies", "contacts", "invoices"],
};

export function canAccess(role: Role, module: Module) {
  return ACCESS[role].includes(module);
}

export function canDo(role: Role, action: Action) {
  return ACTIONS[role].includes(action);
}

export function canWrite(role: Role, module: Module) {
  return canAccess(role, module) && !(READ_ONLY[role] ?? []).includes(module);
}

export function modulesFor(role: Role) {
  return ACCESS[role];
}

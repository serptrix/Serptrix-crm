import {
  LayoutDashboard, Users, CalendarCheck, Contact, Building2, Handshake, ListTodo, Activity, FileText,
  FolderKanban, Receipt, BarChart3, UsersRound, Settings, ScrollText, Trash2, KanbanSquare,
  type LucideIcon,
} from "lucide-react";
import type { Module } from "@/lib/rbac";

export type NavItem = { href: string; label: string; icon: LucideIcon; module: Module };
export type NavGroup = { label: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" },
      { href: "/today", label: "Today's Leads", icon: CalendarCheck, module: "today" },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/leads", label: "Leads", icon: Users, module: "leads" },
      { href: "/pipeline", label: "Pipeline", icon: KanbanSquare, module: "leads" },
      { href: "/deals", label: "Deals", icon: Handshake, module: "deals" },
      { href: "/proposals", label: "Proposals", icon: FileText, module: "proposals" },
    ],
  },
  {
    label: "Clients",
    items: [
      { href: "/companies", label: "Companies", icon: Building2, module: "companies" },
      { href: "/contacts", label: "Contacts", icon: Contact, module: "contacts" },
    ],
  },
  {
    label: "Work",
    items: [
      { href: "/tasks", label: "Follow-ups & Tasks", icon: ListTodo, module: "tasks" },
      { href: "/activities", label: "Activities", icon: Activity, module: "activities" },
      { href: "/projects", label: "Projects", icon: FolderKanban, module: "projects" },
      { href: "/invoices", label: "Invoices", icon: Receipt, module: "invoices" },
    ],
  },
  {
    label: "Admin",
    items: [
      { href: "/reports", label: "Reports", icon: BarChart3, module: "reports" },
      { href: "/team", label: "Team", icon: UsersRound, module: "team" },
      { href: "/settings", label: "Settings", icon: Settings, module: "settings" },
      { href: "/audit", label: "Audit log", icon: ScrollText, module: "audit" },
      { href: "/trash", label: "Trash", icon: Trash2, module: "trash" },
    ],
  },
];

"use client";
import { useLookups, useMe } from "@/components/layout/app-context";
import { ROLE_LABELS } from "@/lib/constants";

/** Users the current user may assign sales records to. */
export function useAssignableUsers(kind: "sales" | "projects" | "all" = "sales") {
  const { users } = useLookups();
  const me = useMe();
  const pool = users.filter((u) =>
    kind === "sales" ? ["SALES_EXECUTIVE", "SALES_MANAGER", "ADMIN"].includes(u.role) : kind === "projects" ? ["PROJECT_MANAGER", "ADMIN"].includes(u.role) : true,
  );
  if (me.role === "ADMIN" || kind !== "sales") return pool;
  if (me.role === "SALES_MANAGER") return pool.filter((u) => u.id === me.id || u.managerId === me.id);
  return pool.filter((u) => u.id === me.id);
}

export function UserOptions({ kind = "sales", empty = "Unassigned" }: { kind?: "sales" | "projects" | "all"; empty?: string | false }) {
  const users = useAssignableUsers(kind);
  return (
    <>
      {empty !== false && <option value="">{empty}</option>}
      {users.map((u) => (
        <option key={u.id} value={u.id}>
          {u.name} · {ROLE_LABELS[u.role]}
        </option>
      ))}
    </>
  );
}

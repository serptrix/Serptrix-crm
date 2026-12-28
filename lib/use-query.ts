"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useTransition } from "react";

/** Read/update URL search params; any change other than `page` resets pagination. */
export function useQueryParams() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const set = useCallback(
    (updates: Record<string, string | null | undefined>, opts: { replace?: boolean } = {}) => {
      const params = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(updates)) {
        if (v === null || v === undefined || v === "") params.delete(k);
        else params.set(k, v);
      }
      if (!("page" in updates)) params.delete("page");
      const url = `${pathname}${params.toString() ? `?${params}` : ""}`;
      start(() => (opts.replace ? router.replace(url, { scroll: false }) : router.push(url, { scroll: false })));
    },
    [sp, pathname, router],
  );
  return { params: sp, set, pending, get: (k: string) => sp.get(k) ?? "" };
}

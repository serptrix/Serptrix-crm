"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryParams } from "@/lib/use-query";
import { number } from "@/lib/utils";

export function Pagination({ page, pageSize, total }: { page: number; pageSize: number; total: number }) {
  const { set } = useQueryParams();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line-subtle px-4 py-3 sm:flex-row">
      <p className="text-small text-text-muted">
        Showing <span className="num font-semibold text-text">{number(from)}–{number(to)}</span> of <span className="num font-semibold text-text">{number(total)}</span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>
          <ChevronLeft /> Previous
        </Button>
        <span className="num text-small text-text-muted">{page} / {pages}</span>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => set({ page: String(page + 1) })}>
          Next <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

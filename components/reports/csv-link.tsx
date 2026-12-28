"use client";
import { Download } from "lucide-react";
import { useSearchParams } from "next/navigation";

export function CsvLink({ report }: { report: string }) {
  const sp = useSearchParams();
  const qs = new URLSearchParams(sp.toString());
  qs.set("report", report);
  return (
    <a href={`/api/reports/export?${qs}`} download className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-small font-semibold text-link hover:bg-navy-50 dark:hover:bg-white/10">
      <Download className="h-3.5 w-3.5" /> CSV
    </a>
  );
}

"use client";
import { Download } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";

export function ExportButton({ endpoint, label = "Export CSV" }: { endpoint: string; label?: string }) {
  const sp = useSearchParams();
  return (
    <Button variant="secondary" asChild>
      <a href={`${endpoint}?${sp.toString()}`} download><Download /> {label}</a>
    </Button>
  );
}

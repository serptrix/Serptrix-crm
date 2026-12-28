import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export default function NotFound() {
  return (
    <div className="grid min-h-[70dvh] place-items-center">
      <EmptyState
        icon={SearchX}
        title="Page not found"
        description="It may have been deleted, or the link is wrong."
        action={<Button asChild><Link href="/dashboard">Go to dashboard</Link></Button>}
      />
    </div>
  );
}

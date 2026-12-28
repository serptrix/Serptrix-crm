import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export default function Forbidden() {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg">
      <EmptyState
        icon={ShieldAlert}
        title="You don't have access to this page"
        description="Your role doesn't include this area. Ask an admin if you need it."
        action={<Button asChild><Link href="/dashboard">Back to dashboard</Link></Button>}
      />
    </div>
  );
}

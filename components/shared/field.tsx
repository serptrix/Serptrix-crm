import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

export function Field({
  label,
  error,
  hint,
  required,
  children,
  className,
  htmlFor,
}: {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
  htmlFor?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <Label htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-danger-text">*</span>}
        </Label>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-small text-danger-text">{error}</p>
      ) : hint ? (
        <p className="text-small text-text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

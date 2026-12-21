import { Loader2 } from "lucide-react";

interface ComponentLoaderProps {
  message?: string;
}

export function ComponentLoader({
  message = "Loading component...",
}: ComponentLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[120px] items-center justify-center rounded-xl border border-border bg-card/50 p-6"
    >
      <div className="flex items-center gap-3">
        <Loader2
          className="h-5 w-5 animate-spin text-primary"
          aria-hidden="true"
        />

        <span className="text-sm text-muted-foreground">
          {message}
        </span>
      </div>
    </div>
  );
}
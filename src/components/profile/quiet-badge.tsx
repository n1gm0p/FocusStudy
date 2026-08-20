import { cn } from "@/lib/utils";

export function QuietBadge({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-background/80 px-2.5 py-1 text-xs text-muted-foreground ring-1 ring-border/60",
        className,
      )}
    >
      {children}
    </span>
  );
}

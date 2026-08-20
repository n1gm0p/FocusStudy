import { cn } from "@/lib/utils";

export function InsetGroup({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("overflow-hidden rounded-2xl bg-background", className)}>
      {children}
    </div>
  );
}

export function InsetRow({
  icon,
  label,
  value,
  detail,
  showDivider = false,
  className,
}: {
  icon?: React.ReactNode;
  label: string;
  value?: string;
  detail?: React.ReactNode;
  showDivider?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("relative flex items-center gap-3 px-4 py-3.5", className)}>
      {showDivider ? (
        <div
          aria-hidden
          className={cn(
            "absolute top-0 right-4 h-px bg-border",
            icon ? "left-14" : "left-4",
          )}
        />
      ) : null}
      {icon ? (
        <span className="flex size-7 shrink-0 items-center justify-center text-muted-foreground">
          {icon}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <p className="text-sm text-foreground">{label}</p>
        {detail}
      </div>
      {value !== undefined ? (
        <p className="shrink-0 text-sm tabular-nums text-muted-foreground">
          {value}
        </p>
      ) : null}
    </div>
  );
}

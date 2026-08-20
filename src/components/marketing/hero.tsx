import { Timer } from "lucide-react";

/** Server Component — no client hydration surface on the landing hero. */
export function Hero() {
  return (
    <div className="flex flex-col items-center gap-5">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <Timer className="size-6" aria-hidden />
      </span>
      <h1 className="font-heading text-4xl font-medium tracking-tight sm:text-5xl">
        Focus Space
      </h1>
      <p className="max-w-xl text-balance text-muted-foreground">
        Run timed deep work sessions, keep them offline-first in your browser,
        and sync your history when you are back online.
      </p>
    </div>
  );
}

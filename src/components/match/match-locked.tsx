import { Lock } from "lucide-react";

import { InsetGroup } from "@/components/ui/inset-group";

export function MatchLocked() {
  return (
    <InsetGroup className="text-muted-foreground">
      <div className="flex items-start gap-3 px-5 py-5">
        <Lock
          className="mt-0.5 size-4 shrink-0"
          strokeWidth={1.75}
        />
        <p className="text-sm leading-relaxed">
          You need a 3-day streak to unlock Matchmaking
        </p>
      </div>
    </InsetGroup>
  );
}

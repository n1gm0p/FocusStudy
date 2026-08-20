"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function DeepSpaceToggle({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <Label htmlFor="deep-space-mode">Deep Space Mode</Label>
        <p id="deep-space-mode-hint" className="text-sm leading-relaxed text-muted-foreground">
          Total isolation. Pure black screen. No pauses.
        </p>
      </div>
      <Switch
        id="deep-space-mode"
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-describedby="deep-space-mode-hint"
      />
    </div>
  );
}

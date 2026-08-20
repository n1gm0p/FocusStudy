"use client";

import { Toaster } from "sonner";

export function AppToaster() {
  return (
    <Toaster
      position="top-center"
      duration={4500}
      visibleToasts={1}
      gap={8}
      offset={16}
      theme="light"
      toastOptions={{
        classNames: {
          toast:
            "rounded-2xl border border-border/80 bg-background text-foreground shadow-sm",
          title: "text-sm font-medium",
          description: "text-sm text-muted-foreground",
        },
      }}
    />
  );
}

"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { goOfflineCapable, isBrowserOffline } from "@/lib/offline-nav";

export function StartFocusButton() {
  return (
    <Button asChild size="cta" className="sm:w-fit sm:min-w-44">
      <Link
        href="/focus"
        onClick={(event) => {
          if (isBrowserOffline()) {
            event.preventDefault();
            goOfflineCapable("/focus");
          }
        }}
      >
        Start Focus
      </Link>
    </Button>
  );
}

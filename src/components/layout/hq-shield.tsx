"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Shield } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useUserSocket } from "@/lib/realtime/use-user-socket";
import { cn } from "@/lib/utils";

export function HqShield({
  hasPending: initialHasPending,
}: {
  hasPending: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const pathnameRef = useRef(pathname);
  const [socketPending, setSocketPending] = useState(false);
  const hqActive = pathname === "/hq-panel" || pathname.startsWith("/hq-panel/");

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  if (hqActive && socketPending) {
    setSocketPending(false);
  }

  const hasPending = !hqActive && (socketPending || initialHasPending);

  useUserSocket({
    onReportNew: () => {
      const path = pathnameRef.current;

      if (path === "/hq-panel" || path.startsWith("/hq-panel/")) {
        router.refresh();
        return;
      }

      setSocketPending(true);
    },
  });

  return (
    <Button
      asChild
      variant="ghost"
      size="icon"
      className={cn(
        "rounded-full text-muted-foreground",
        hqActive && "bg-muted text-foreground",
        hasPending && "text-[#555555]",
      )}
    >
      <Link
        href="/hq-panel"
        aria-label="Reports"
        aria-current={hqActive ? "page" : undefined}
        onClick={() => setSocketPending(false)}
      >
        <Shield
          strokeWidth={hasPending || hqActive ? 2.25 : 1.75}
          className={cn(hasPending && "fill-[#555555] text-[#555555]")}
        />
      </Link>
    </Button>
  );
}

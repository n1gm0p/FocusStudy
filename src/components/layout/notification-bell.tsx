"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useUserSocket } from "@/lib/realtime/use-user-socket";
import { cn } from "@/lib/utils";

export function NotificationBell({
  hasUnread: initialHasUnread,
}: {
  hasUnread: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const pathnameRef = useRef(pathname);
  const [socketUnread, setSocketUnread] = useState(false);
  const notificationsActive =
    pathname === "/notifications" || pathname.startsWith("/notifications/");

  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  if (notificationsActive && socketUnread) {
    setSocketUnread(false);
  }

  const hasUnread = !notificationsActive && (socketUnread || initialHasUnread);

  useUserSocket({
    onNotificationNew: () => {
      const path = pathnameRef.current;

      if (path === "/notifications" || path.startsWith("/notifications/")) {
        router.refresh();
        return;
      }

      setSocketUnread(true);
    },
  });

  return (
    <Button
      asChild
      variant="ghost"
      size="icon"
      className={cn(
        "rounded-full text-muted-foreground",
        notificationsActive && "bg-muted text-foreground",
        hasUnread && "text-[#555555]",
      )}
    >
      <Link
        href="/notifications"
        aria-label="Notifications"
        aria-current={notificationsActive ? "page" : undefined}
        onClick={() => setSocketUnread(false)}
      >
        <Bell
          strokeWidth={hasUnread || notificationsActive ? 2.25 : 1.75}
          className={cn(hasUnread && "fill-[#555555] text-[#555555]")}
        />
      </Link>
    </Button>
  );
}

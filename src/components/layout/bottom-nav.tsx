"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DoorOpen, Hash, House, User } from "lucide-react";

import { cn } from "@/lib/utils";

type BottomNavProps = {
  username: string;
};

export function BottomNav({ username }: BottomNavProps) {
  const pathname = usePathname();
  const profileHref = `/u/${username}`;

  const homeActive =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const roomsActive = pathname === "/rooms" || pathname.startsWith("/rooms/");
  const channelsActive =
    pathname === "/channels" ||
    pathname.startsWith("/channels/") ||
    pathname.startsWith("/c/");
  const profileActive =
    pathname === profileHref || pathname.startsWith(`${profileHref}/`);

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border/60 bg-background/80 backdrop-blur-md"
    >
      <div className="mx-auto flex h-14 max-w-4xl items-stretch justify-around px-2 pb-[env(safe-area-inset-bottom)]">
        <Link
          href="/dashboard"
          aria-current={homeActive ? "page" : undefined}
          className={cn(
            "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] tracking-wide",
            homeActive ? "text-primary" : "text-muted-foreground",
          )}
        >
          <House className="size-5" strokeWidth={homeActive ? 2.25 : 1.75} />
          <span>Home</span>
        </Link>

        <Link
          href="/rooms"
          aria-current={roomsActive ? "page" : undefined}
          className={cn(
            "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] tracking-wide",
            roomsActive ? "text-primary" : "text-muted-foreground",
          )}
        >
          <DoorOpen className="size-5" strokeWidth={roomsActive ? 2.25 : 1.75} />
          <span>Rooms</span>
        </Link>

        <Link
          href="/channels"
          aria-current={channelsActive ? "page" : undefined}
          className={cn(
            "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] tracking-wide",
            channelsActive ? "text-primary" : "text-muted-foreground",
          )}
        >
          <Hash className="size-5" strokeWidth={channelsActive ? 2.25 : 1.75} />
          <span>Channels</span>
        </Link>

        <Link
          href={profileHref}
          aria-current={profileActive ? "page" : undefined}
          className={cn(
            "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] tracking-wide",
            profileActive ? "text-primary" : "text-muted-foreground",
          )}
        >
          <User className="size-5" strokeWidth={profileActive ? 2.25 : 1.75} />
          <span>Profile</span>
        </Link>
      </div>
    </nav>
  );
}

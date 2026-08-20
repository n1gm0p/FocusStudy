"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Search, Sparkles, Trophy } from "lucide-react";

import { HqShield } from "@/components/layout/hq-shield";
import { NotificationBell } from "@/components/layout/notification-bell";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/features/auth/actions";
import { cn } from "@/lib/utils";

type SiteHeaderProps = {
  /** When set, shows signed-in actions. Brand still links to dashboard. */
  userLabel: string | null;
  hasUnreadNotifications?: boolean;
  isAdmin?: boolean;
  hasPendingReports?: boolean;
};

export function SiteHeader({
  userLabel,
  hasUnreadNotifications = false,
  isAdmin = false,
  hasPendingReports = false,
}: SiteHeaderProps) {
  const pathname = usePathname();
  const searchActive =
    pathname === "/search" || pathname.startsWith("/search/");
  const matchActive = pathname === "/match" || pathname.startsWith("/match/");
  const leaderboardActive =
    pathname === "/leaderboard" || pathname.startsWith("/leaderboard/");

  return (
    <header className="relative z-10 border-b border-border/60 bg-background">
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-6 py-4">
        <Link
          href={userLabel ? "/dashboard" : "/"}
          className="min-w-0 truncate font-heading font-semibold"
        >
          Focus Space
        </Link>

        {userLabel ? (
          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              asChild
              variant="ghost"
              size="icon"
              className={cn(
                "rounded-full text-muted-foreground",
                matchActive && "bg-muted text-foreground",
              )}
            >
              <Link
                href="/match"
                aria-label="Match"
                aria-current={matchActive ? "page" : undefined}
              >
                <Sparkles strokeWidth={matchActive ? 2.25 : 1.75} />
              </Link>
            </Button>

            <Button
              asChild
              variant="ghost"
              size="icon"
              className={cn(
                "rounded-full text-muted-foreground",
                leaderboardActive && "bg-muted text-foreground",
              )}
            >
              <Link
                href="/leaderboard"
                aria-label="Leaderboard"
                aria-current={leaderboardActive ? "page" : undefined}
              >
                <Trophy strokeWidth={leaderboardActive ? 2.25 : 1.75} />
              </Link>
            </Button>

            <Button
              asChild
              variant="ghost"
              size="icon"
              className={cn(
                "rounded-full text-muted-foreground",
                searchActive && "bg-muted text-foreground",
              )}
            >
              <Link
                href="/search"
                aria-label="Search"
                aria-current={searchActive ? "page" : undefined}
              >
                <Search strokeWidth={searchActive ? 2.25 : 1.75} />
              </Link>
            </Button>

            <NotificationBell hasUnread={hasUnreadNotifications} />

            {isAdmin ? <HqShield hasPending={hasPendingReports} /> : null}

            <form action={signOutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                aria-label="Sign out"
                className="rounded-full text-muted-foreground"
              >
                <LogOut strokeWidth={1.75} />
              </Button>
            </form>
          </div>
        ) : null}
      </div>
    </header>
  );
}

import Link from "next/link";

import { cn } from "@/lib/utils";

export function ProfileOwnerNav({
  username,
  active,
}: {
  username: string;
  active: "profile" | "diary";
}) {
  const base = `/u/${username}`;

  return (
    <nav
      className="flex w-full gap-1 rounded-full bg-muted/60 p-1"
      aria-label="Profile"
    >
      <NavTab href={base} label="Profile" selected={active === "profile"} />
      <NavTab
        href={`${base}/diary`}
        label="Diary"
        selected={active === "diary"}
      />
    </nav>
  );
}

function NavTab({
  href,
  label,
  selected,
}: {
  href: string;
  label: string;
  selected: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={selected ? "page" : undefined}
      className={cn(
        "flex-1 rounded-full px-3 py-1.5 text-center text-xs transition-colors",
        selected
          ? "bg-background text-foreground"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}

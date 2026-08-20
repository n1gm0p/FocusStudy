import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { GlobalSearch } from "@/components/search/global-search";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Search · Focus Space" };

export default async function SearchPage() {
  const user = await requireUser();

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <PageHeader title="Search" subtitle="Find posts and people." />
      <GlobalSearch viewerId={user.id} />
    </div>
  );
}

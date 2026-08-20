import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/page-header";
import { SocialPeopleList } from "@/components/profile/social-people-list";
import {
  getProfileSocialList,
  isSocialListKind,
  SOCIAL_LIST_LABEL,
} from "@/features/social/lists";

type SocialListPageProps = {
  params: Promise<{ username: string; list: string }>;
};

export async function generateMetadata({
  params,
}: SocialListPageProps): Promise<Metadata> {
  const { username, list } = await params;

  if (!isSocialListKind(list)) {
    return { title: "Not found · Focus Space" };
  }

  return {
    title: `${SOCIAL_LIST_LABEL[list]} · @${username.trim().toLowerCase()} · Focus Space`,
  };
}

export default async function ProfileSocialListPage({
  params,
}: SocialListPageProps) {
  const { username, list } = await params;

  if (!isSocialListKind(list)) {
    notFound();
  }

  const data = await getProfileSocialList(username, list);

  if (!data) {
    notFound();
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8">
      <div className="flex flex-col gap-3">
        <BackLink href={`/u/${data.username}`}>@{data.username}</BackLink>
        <PageHeader title={SOCIAL_LIST_LABEL[data.kind]} />
      </div>

      <SocialPeopleList people={data.people} />
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ProfileView } from "@/components/profile/profile-view";
import { readClientTimeZone } from "@/features/focus/read-timezone";
import { getPublicProfile } from "@/features/profile/get-profile";
import { getSessionUser } from "@/lib/auth/session";

type ProfilePageProps = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const profile = await getPublicProfile(username);

  if (!profile) {
    return { title: "Not found · Focus Space" };
  }

  return { title: `${profile.username} · Focus Space` };
}

export default async function PublicProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  const viewer = await getSessionUser();
  const timeZone = await readClientTimeZone();
  const profile = await getPublicProfile(username, {
    viewerId: viewer?.id ?? null,
    timeZone,
  });

  if (!profile) {
    notFound();
  }

  return <ProfileView profile={profile} />;
}

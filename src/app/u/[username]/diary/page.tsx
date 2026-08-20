import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DiaryArchive } from "@/components/profile/diary-archive";
import { ProfileHeader } from "@/components/profile/profile-header";
import { listReflectionsForUser } from "@/features/diary/repository";
import { readClientTimeZone } from "@/features/focus/read-timezone";
import { getPublicProfile } from "@/features/profile/get-profile";
import { getSessionUser } from "@/lib/auth/session";

type DiaryPageProps = {
  params: Promise<{ username: string }>;
};

function isOwner(
  viewerUsername: string | undefined,
  paramUsername: string,
): boolean {
  return (
    !!viewerUsername &&
    viewerUsername === paramUsername.trim().toLowerCase()
  );
}

export async function generateMetadata({
  params,
}: DiaryPageProps): Promise<Metadata> {
  const viewer = await getSessionUser();
  const { username } = await params;

  if (!isOwner(viewer?.username, username)) {
    return { title: "Not found · Focus Space" };
  }

  return {
    title: "Diary · Focus Space",
    robots: { index: false, follow: false },
  };
}

export default async function ProfileDiaryPage({ params }: DiaryPageProps) {
  const viewer = await getSessionUser();
  const { username } = await params;

  if (!viewer || !isOwner(viewer.username, username)) {
    notFound();
  }

  const timeZone = await readClientTimeZone();
  const [profile, entries] = await Promise.all([
    getPublicProfile(viewer.username, {
      viewerId: viewer.id,
      timeZone,
    }),
    listReflectionsForUser(viewer.id),
  ]);

  if (!profile) {
    notFound();
  }

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col">
      <ProfileHeader profile={profile} active="diary" />
      <div className="mt-8">
        <DiaryArchive entries={entries} />
      </div>
    </div>
  );
}

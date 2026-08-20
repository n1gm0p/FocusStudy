import Link from "next/link";

import { PetAvatar, SPECIES_LABEL } from "@/components/pet/pet-avatar";
import { DeleteAccountButton } from "@/components/profile/delete-account-button";
import { FocusActivityGrid } from "@/components/profile/focus-activity-grid";
import { ProfileHeader } from "@/components/profile/profile-header";
import { InsetGroup } from "@/components/ui/inset-group";
import type { PublicProfile } from "@/features/profile/get-profile";
import { formatFocusDuration } from "@/lib/duration";

function Stat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1 px-2 text-center">
      <p className="text-xl font-medium tracking-tight tabular-nums sm:text-2xl">
        {value}
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function SocialCountLink({
  href,
  label,
  value,
}: {
  href: string;
  label: string;
  value: number;
}) {
  return (
    <Link
      href={href}
      className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-1 text-center transition-colors hover:bg-muted/50 active:bg-muted/70"
    >
      <p className="text-base tabular-nums text-foreground">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </Link>
  );
}

export function ProfileView({ profile }: { profile: PublicProfile }) {
  const dayLabel = profile.streakDays === 1 ? "day" : "days";
  const base = `/u/${profile.username}`;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col">
      <ProfileHeader profile={profile} active="profile" />

      <div className="mt-8 flex flex-col gap-8 sm:gap-10">
        <InsetGroup>
          <div className="flex items-stretch justify-between gap-1 px-2 py-5">
            <Stat
              label="Focus"
              value={formatFocusDuration(profile.totalFocusSec)}
            />
            <div aria-hidden className="w-px self-stretch bg-border" />
            <Stat label="Streak" value={`${profile.streakDays} ${dayLabel}`} />
            <div aria-hidden className="w-px self-stretch bg-border" />
            <Stat label="Sessions" value={String(profile.totalSessions)} />
          </div>
        </InsetGroup>

        <FocusActivityGrid sessions={profile.activitySessions} />

        {profile.pet ? (
          <InsetGroup>
            <div className="flex items-center gap-4 px-5 py-5">
              <PetAvatar
                species={profile.pet.species}
                className="rounded-full bg-muted"
              />
              <div className="flex min-w-0 flex-col gap-0.5 text-left">
                <p className="truncate text-sm text-foreground">
                  {profile.pet.name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {profile.pet.name === SPECIES_LABEL[profile.pet.species]
                    ? `Level ${profile.pet.level}`
                    : `${SPECIES_LABEL[profile.pet.species]} · Level ${profile.pet.level}`}
                </p>
              </div>
            </div>
          </InsetGroup>
        ) : null}

        <InsetGroup>
          <div className="flex items-stretch justify-between gap-1 px-1 py-3 sm:px-2 sm:py-4">
            <SocialCountLink
              href={`${base}/followers`}
              label="Followers"
              value={profile.counts.followers}
            />
            <div aria-hidden className="w-px self-stretch bg-border" />
            <SocialCountLink
              href={`${base}/following`}
              label="Following"
              value={profile.counts.following}
            />
            <div aria-hidden className="w-px self-stretch bg-border" />
            <SocialCountLink
              href={`${base}/friends`}
              label="Friends"
              value={profile.counts.friends}
            />
          </div>
        </InsetGroup>

        {profile.isOwnProfile ? (
          <div className="flex justify-center">
            <DeleteAccountButton />
          </div>
        ) : null}
      </div>
    </div>
  );
}

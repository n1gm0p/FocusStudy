import Link from "next/link";
import { AlertTriangle, Camera, Send, Video } from "lucide-react";

import { ReportMenu } from "@/components/channels/report-menu";
import { companionCaption } from "@/components/pet/pet-avatar";
import { EditProfileSheet } from "@/components/profile/edit-profile-sheet";
import { FocusingNowBadge } from "@/components/profile/focusing-now-badge";
import { ProfileOwnerNav } from "@/components/profile/profile-owner-nav";
import { ProfileSocialActions } from "@/components/profile/profile-social-actions";
import { QuietBadge } from "@/components/profile/quiet-badge";
import { Button } from "@/components/ui/button";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import { channelHref } from "@/features/channels/schema";
import { INTEREST_LABEL, STATUS_LABEL } from "@/features/profile/customization";
import type { PublicProfile } from "@/features/profile/get-profile";

function ProfileSocialLinks({
  telegramUsername,
  instagramUsername,
  tiktokUsername,
}: {
  telegramUsername: string | null;
  instagramUsername: string | null;
  tiktokUsername: string | null;
}) {
  if (!telegramUsername && !instagramUsername && !tiktokUsername) {
    return null;
  }

  return (
    <div className="mt-2 flex flex-row items-center justify-center gap-4">
      {telegramUsername ? (
        <a
          href={`https://t.me/${telegramUsername}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Telegram"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          <Send className="size-5" strokeWidth={1.75} />
        </a>
      ) : null}
      {instagramUsername ? (
        <a
          href={`https://instagram.com/${instagramUsername}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          <Camera className="size-5" strokeWidth={1.75} />
        </a>
      ) : null}
      {tiktokUsername ? (
        <a
          href={`https://www.tiktok.com/@${tiktokUsername}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="TikTok"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          <Video className="size-5" strokeWidth={1.75} />
        </a>
      ) : null}
    </div>
  );
}

export function ProfileHeader({
  profile,
  active = "profile",
}: {
  profile: PublicProfile;
  active?: "profile" | "diary";
}) {
  const { customization } = profile;
  const companionLine = profile.pet
    ? companionCaption(
        profile.pet.name,
        profile.pet.species,
        profile.pet.level,
      )
    : null;

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative flex size-20 items-center justify-center rounded-full bg-background ring-2 ring-border ring-offset-2 ring-offset-muted/30 sm:size-24 sm:ring-offset-4">
        <FocusAvatar
          avatarUrl={profile.avatarUrl}
          petSpecies={profile.pet?.species}
          size="lg"
          className="size-full"
        />
      </div>

      <div className="mt-3 flex max-w-lg flex-col items-center gap-1.5">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <h1 className="font-heading text-2xl font-medium tracking-tight sm:text-3xl">
            @{profile.username}
          </h1>
          {profile.isOwnProfile || !profile.viewerRelation ? null : (
            <ReportMenu type="user" id={profile.username} />
          )}
          {profile.warnings > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2 py-0.5 text-xs text-red-500">
              <AlertTriangle className="size-3" strokeWidth={1.75} />
              {profile.warnings}{" "}
              {profile.warnings === 1 ? "Warning" : "Warnings"}
            </span>
          ) : null}
        </div>

        {(customization.status || customization.interest) && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {customization.status ? (
              <QuietBadge>{STATUS_LABEL[customization.status]}</QuietBadge>
            ) : null}
            {customization.interest ? (
              <QuietBadge>
                {INTEREST_LABEL[customization.interest]}
              </QuietBadge>
            ) : null}
          </div>
        )}

        {customization.bio ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {customization.bio}
          </p>
        ) : companionLine ? (
          <p className="text-sm leading-relaxed text-muted-foreground">
            {companionLine}
          </p>
        ) : null}

        <ProfileSocialLinks
          telegramUsername={customization.telegramUsername}
          instagramUsername={customization.instagramUsername}
          tiktokUsername={customization.tiktokUsername}
        />

        <FocusingNowBadge
          username={profile.username}
          initialFocusingNow={profile.focusingNow}
        />
      </div>

      <div className="mt-4 flex flex-row flex-wrap items-center justify-center gap-2">
        {profile.channel ? (
          <Button asChild size="sm" variant="outline" className="rounded-full">
            <Link href={channelHref(profile.channel.handle)}>Visit Channel</Link>
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground/70">No channel yet</p>
        )}

        {profile.isOwnProfile ? (
          <>
            <EditProfileSheet
              initial={customization}
              avatarUrl={profile.avatarUrl}
              petSpecies={profile.pet?.species ?? null}
            />
            <Button asChild variant="link" className="h-auto px-2 text-sm">
              <Link href="/analytics">Analytics</Link>
            </Button>
          </>
        ) : null}
      </div>

      {profile.isOwnProfile ? (
        <div className="mt-3 w-full max-w-sm">
          <ProfileOwnerNav username={profile.username} active={active} />
        </div>
      ) : null}

      {profile.viewerRelation ? (
        <div className="mt-4 w-full max-w-sm">
          <ProfileSocialActions
            username={profile.username}
            relation={profile.viewerRelation}
          />
        </div>
      ) : null}
    </div>
  );
}

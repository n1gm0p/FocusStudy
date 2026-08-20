"use client";

import { Dialog } from "radix-ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import {
  FOCUS_STATUSES,
  INTEREST_BADGES,
  INTEREST_LABEL,
  STATUS_LABEL,
  type ProfileCustomization,
} from "@/features/profile/customization";
import {
  updateAvatar,
  updateProfileCustomization,
} from "@/features/profile/actions";
import type { FocusStatus, InterestBadge, PetSpecies } from "@/generated/prisma/enums";
import { compressImageToAvatarDataUrl } from "@/lib/compress-image";
import { cn } from "@/lib/utils";

type EditProfileSheetProps = {
  initial: ProfileCustomization;
  avatarUrl: string | null;
  petSpecies: PetSpecies | null;
};

function SocialField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <input
        value={value}
        maxLength={50}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        className="h-11 rounded-2xl bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/30"
      />
    </label>
  );
}

export function EditProfileSheet({
  initial,
  avatarUrl,
  petSpecies,
}: EditProfileSheetProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState(avatarUrl);

  const [status, setStatus] = useState<FocusStatus | null>(initial.status);
  const [interest, setInterest] = useState<InterestBadge | null>(
    initial.interest,
  );
  const [bio, setBio] = useState(initial.bio ?? "");
  const [telegramUsername, setTelegramUsername] = useState(
    initial.telegramUsername ?? "",
  );
  const [instagramUsername, setInstagramUsername] = useState(
    initial.instagramUsername ?? "",
  );
  const [tiktokUsername, setTiktokUsername] = useState(
    initial.tiktokUsername ?? "",
  );

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateProfileCustomization({
        status,
        bio,
        interest,
        telegramUsername,
        instagramUsername,
        tiktokUsername,
      });

      if (!result.ok) {
        setError(result.error ?? "Could not save");
        return;
      }

      setOpen(false);
      router.refresh();
    });
  }

  function onPickPhoto(file: File | undefined) {
    if (!file) {
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        const dataUrl = await compressImageToAvatarDataUrl(file);
        const result = await updateAvatar(dataUrl);

        if (!result.ok) {
          setError(result.error ?? "Could not save photo");
          return;
        }

        setPreviewUrl(dataUrl);
        router.refresh();
      } catch {
        setError("Could not read image");
      }
    });
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" size="sm" variant="outline" className="rounded-full">
          Edit Profile
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/10" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto rounded-t-[1.75rem] bg-background p-6 shadow-none ring-1 ring-border/50 sm:inset-y-6 sm:right-6 sm:left-auto sm:w-full sm:max-w-md sm:rounded-[1.75rem]">
          <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-border sm:hidden" />
          <Dialog.Title className="font-heading text-xl font-medium tracking-tight">
            Edit profile
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            Quiet accents only. Nothing loud.
          </Dialog.Description>

          <div className="mt-8 flex flex-col gap-8">
            <section className="flex flex-col items-center gap-3">
              <FocusAvatar
                avatarUrl={previewUrl}
                petSpecies={petSpecies}
                size="lg"
              />
              <label className="text-sm text-muted-foreground">
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={pending}
                  onChange={(event) => {
                    onPickPhoto(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <span className="cursor-pointer underline-offset-4 hover:underline">
                  Change photo
                </span>
              </label>
            </section>

            <section className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">Bio</p>
              <input
                value={bio}
                maxLength={60}
                onChange={(event) => setBio(event.target.value)}
                placeholder="Learning React"
                className="h-11 rounded-2xl bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/30"
              />
              <p className="text-xs text-muted-foreground tabular-nums">
                {bio.length}/60
              </p>
            </section>

            <section className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">Socials</p>
              <p className="text-xs text-muted-foreground">
                Username only — no @ or links.
              </p>
              <SocialField
                label="Telegram"
                value={telegramUsername}
                onChange={setTelegramUsername}
                placeholder="username"
              />
              <SocialField
                label="Instagram"
                value={instagramUsername}
                onChange={setInstagramUsername}
                placeholder="username"
              />
              <SocialField
                label="TikTok"
                value={tiktokUsername}
                onChange={setTiktokUsername}
                placeholder="username"
              />
            </section>

            <section className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">Status</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setStatus(null)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs ring-1 ring-border/60",
                    status === null
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-muted/50",
                  )}
                >
                  None
                </button>
                {FOCUS_STATUSES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setStatus(value)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs ring-1 ring-border/60",
                      status === value
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:bg-muted/50",
                    )}
                  >
                    {STATUS_LABEL[value]}
                  </button>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">Interest</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setInterest(null)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs ring-1 ring-border/60",
                    interest === null
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-muted/50",
                  )}
                >
                  None
                </button>
                {INTEREST_BADGES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setInterest(value)}
                    className={cn(
                      "rounded-full px-3 py-1.5 text-xs ring-1 ring-border/60",
                      interest === value
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:bg-muted/50",
                    )}
                  >
                    {INTEREST_LABEL[value]}
                  </button>
                ))}
              </div>
            </section>

            {error ? (
              <p className="text-sm text-destructive">{error}</p>
            ) : null}

            <div className="flex gap-2 pt-2">
              <Dialog.Close asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="pill"
                  className="flex-1"
                >
                  Cancel
                </Button>
              </Dialog.Close>
              <Button
                type="button"
                size="pill"
                className="flex-1"
                disabled={pending}
                onClick={save}
              >
                {pending ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

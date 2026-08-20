"use client";

import { Dialog } from "radix-ui";
import { Lock, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { createCustomRoom } from "@/features/rooms/actions";

export function CreateRoomSheet({
  locked = false,
  currentHours = 0,
  requiredHours = 54,
}: {
  locked?: boolean;
  currentHours?: number;
  requiredHours?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  if (locked) {
    return (
      <div className="flex flex-col items-end gap-1">
        <Button
          type="button"
          size="sm"
          disabled
          className="gap-1.5 rounded-full"
          title={`Current: ${currentHours} / ${requiredHours} hours`}
        >
          <Lock className="size-3.5" strokeWidth={1.75} aria-hidden />
          Create Room
        </Button>
        <p className="text-xs tabular-nums text-muted-foreground">
          Current: {currentHours} / {requiredHours} hours
        </p>
      </div>
    );
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await createCustomRoom({
        name,
        description,
      });

      if (!result.ok || !result.slug) {
        setError(result.error ?? "Could not create room");
        return;
      }

      setOpen(false);
      setName("");
      setDescription("");
      router.push(`/rooms/${result.slug}`);
      router.refresh();
    });
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" size="sm" className="gap-1.5 rounded-full">
          <Plus className="size-4" strokeWidth={2} />
          Create Room
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/10" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto rounded-t-[1.75rem] bg-background p-6 pb-28 shadow-none ring-1 ring-border/50 sm:inset-y-6 sm:right-6 sm:left-auto sm:w-full sm:max-w-md sm:rounded-[1.75rem] sm:pb-6">
          <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-border sm:hidden" />
          <Dialog.Title className="font-heading text-xl font-medium tracking-tight">
            Create room
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            A quiet space for body doubling.
          </Dialog.Description>

          <div className="mt-8 flex flex-col gap-6">
            <section className="flex flex-col gap-2">
              <label
                htmlFor="room-name"
                className="text-sm text-muted-foreground"
              >
                Name
              </label>
              <input
                id="room-name"
                value={name}
                maxLength={50}
                onChange={(event) => setName(event.target.value)}
                placeholder="My Study"
                className="h-11 rounded-2xl bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/30"
              />
            </section>

            <section className="flex flex-col gap-2">
              <label
                htmlFor="room-description"
                className="text-sm text-muted-foreground"
              >
                Description
              </label>
              <input
                id="room-description"
                value={description}
                maxLength={255}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Optional"
                className="h-11 rounded-2xl bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/30"
              />
              <p className="text-xs text-muted-foreground tabular-nums">
                {description.length}/100
              </p>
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
                disabled={pending || name.trim().length < 2}
                onClick={save}
              >
                {pending ? "Creating…" : "Create"}
              </Button>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

"use client";

import { Dialog } from "radix-ui";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { createChannel } from "@/features/channels/actions";
import { channelHandleSchema, channelHref } from "@/features/channels/schema";

export function CreateChannelSheet() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [description, setDescription] = useState("");
  const handleValid = channelHandleSchema.safeParse(handle).success;

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await createChannel({ name, handle, description });

      if (!result.ok || !result.handle) {
        setError(result.error ?? "Could not create channel");
        return;
      }

      setOpen(false);
      setName("");
      setHandle("");
      setDescription("");
      router.push(channelHref(result.handle));
      router.refresh();
    });
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button type="button" size="sm" className="rounded-full gap-1.5">
          <Plus className="size-4" strokeWidth={2} />
          Create Channel
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-foreground/10" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto rounded-t-[1.75rem] bg-background p-6 pb-28 shadow-none ring-1 ring-border/50 sm:inset-y-6 sm:right-6 sm:left-auto sm:w-full sm:max-w-md sm:rounded-[1.75rem] sm:pb-6">
          <div className="mx-auto mb-5 h-1 w-10 rounded-full bg-border sm:hidden" />
          <Dialog.Title className="font-heading text-xl font-medium tracking-tight">
            Create channel
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            One quiet channel per person.
          </Dialog.Description>

          <div className="mt-8 flex flex-col gap-6">
            <section className="flex flex-col gap-2">
              <label
                htmlFor="channel-name"
                className="text-sm text-muted-foreground"
              >
                Name
              </label>
              <input
                id="channel-name"
                value={name}
                maxLength={50}
                onChange={(event) => setName(event.target.value)}
                placeholder="Deep Work"
                className="h-11 rounded-2xl bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/30"
              />
            </section>

            <section className="flex flex-col gap-2">
              <label
                htmlFor="channel-handle"
                className="text-sm text-muted-foreground"
              >
                Handle
              </label>
              <input
                id="channel-handle"
                value={handle}
                maxLength={30}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) =>
                  setHandle(
                    event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                  )
                }
                placeholder="frontend-daily"
                className="h-11 rounded-2xl bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/30"
              />
            </section>

            <section className="flex flex-col gap-2">
              <label
                htmlFor="channel-description"
                className="text-sm text-muted-foreground"
              >
                Description
              </label>
              <input
                id="channel-description"
                value={description}
                maxLength={255}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Optional"
                className="h-11 rounded-2xl bg-muted/40 px-4 text-sm outline-none ring-1 ring-border/50 placeholder:text-muted-foreground/70 focus:ring-primary/30"
              />
            </section>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            <div className="flex gap-2 pt-2">
              <Dialog.Close asChild>
                <Button type="button" variant="outline" size="pill" className="flex-1">
                  Cancel
                </Button>
              </Dialog.Close>
              <Button
                type="button"
                size="pill"
                className="flex-1"
                disabled={pending || name.trim().length < 2 || !handleValid}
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

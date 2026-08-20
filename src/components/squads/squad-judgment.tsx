"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { dissolveSquad, forgivePartner } from "@/features/squads/actions";

export function SquadJudgment({
  roomId,
  isSlacker,
}: {
  roomId: string;
  isSlacker: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (isSlacker) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm leading-relaxed text-muted-foreground">
          You missed your focus goal. The Squad is frozen. Waiting for your
          partner&apos;s judgment...
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm leading-relaxed text-muted-foreground">
        Your partner broke the streak. The Squad is frozen.
      </p>
      <div className="flex flex-col gap-2">
        <Button
          type="button"
          size="cta"
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              const result = await forgivePartner(roomId);

              if (!result.ok) {
                setError(result.error ?? "Could not forgive");
                return;
              }

              router.refresh();
            });
          }}
        >
          Forgive (1 Grace Day)
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="destructive"
              size="pill"
              disabled={pending}
            >
              Break Contract
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Break this contract?</AlertDialogTitle>
              <AlertDialogDescription>
                The Squad will be dissolved. Both of you return to matchmaking.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="pill"
                  className="flex-1"
                >
                  Cancel
                </Button>
              </AlertDialogCancel>
              <AlertDialogAction asChild>
                <Button
                  type="button"
                  variant="destructive"
                  size="pill"
                  className="flex-1"
                  disabled={pending}
                  onClick={() => {
                    startTransition(() => {
                      void dissolveSquad(roomId);
                    });
                  }}
                >
                  Break Contract
                </Button>
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

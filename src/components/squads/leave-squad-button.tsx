"use client";

import { useTransition } from "react";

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
import { leaveSquad } from "@/features/squads/actions";

export function LeaveSquadButton({ roomId }: { roomId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          Leave Squad
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave this Squad?</AlertDialogTitle>
          <AlertDialogDescription>
            You will lose access to the private chat. To find a new partner, you
            will need to go through matchmaking again.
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
                  void leaveSquad(roomId);
                });
              }}
            >
              {pending ? "Leaving…" : "Leave"}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

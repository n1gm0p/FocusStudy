"use client";

import { Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  MatchProfileSetup,
  type MatchProfileInitialData,
} from "@/components/match/match-profile-setup";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function EditMatchProfileDialog({
  initialData,
}: {
  initialData: MatchProfileInitialData;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Edit match profile"
          className="rounded-full"
        >
          <Settings className="size-4" strokeWidth={1.75} />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit match profile</DialogTitle>
          <DialogDescription>Shown on your swipe card.</DialogDescription>
        </DialogHeader>
        <div className="mt-8">
          {open ? (
            <MatchProfileSetup
              initialData={initialData}
              onSaved={() => {
                setOpen(false);
                router.refresh();
              }}
            />
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

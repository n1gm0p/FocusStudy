"use client";

import { X } from "lucide-react";
import { useEffect, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FocusAvatar } from "@/components/ui/focus-avatar";
import {
  enterDeepSpaceFullscreen,
  exitDeepSpaceFullscreen,
} from "@/features/focus/deep-space-fullscreen";

export type DeepSpaceActivePartner = {
  id: string;
  username: string;
  avatarUrl?: string | null;
  pet?: { species?: string | null } | null;
};

export function DeepSpaceOverlay({
  clock,
  ruptured,
  busy,
  onAbort,
  onLeave,
  activePartners = [],
}: {
  clock: string;
  ruptured: boolean;
  busy: boolean;
  onAbort: () => void;
  onLeave: () => void;
  activePartners?: DeepSpaceActivePartner[];
}) {
  const [exitOpen, setExitOpen] = useState(false);

  useEffect(() => {
    if (ruptured) {
      return;
    }

    void enterDeepSpaceFullscreen();

    return () => {
      void exitDeepSpaceFullscreen();
    };
  }, [ruptured]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || busy) {
        return;
      }

      if (ruptured) {
        event.preventDefault();
        void exitDeepSpaceFullscreen().then(onLeave);
        return;
      }

      if (exitOpen) {
        return;
      }

      event.preventDefault();
      setExitOpen(true);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [busy, exitOpen, onLeave, ruptured]);

  function confirmExit() {
    void exitDeepSpaceFullscreen().then(onAbort);
  }

  function leaveRuptured() {
    void exitDeepSpaceFullscreen().then(onLeave);
  }

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden overscroll-none bg-black select-none">
      {ruptured ? (
        <div className="flex max-w-sm flex-col items-center gap-8 px-6">
          <p className="text-center font-light tracking-[0.28em] text-white/70 uppercase">
            Focus ruptured
          </p>
          <p className="text-center text-sm leading-relaxed text-white/40">
            You left the tab. This session earned no XP.
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={leaveRuptured}
            className="text-white/45 hover:bg-transparent hover:text-white/70"
          >
            Leave
          </Button>
        </div>
      ) : (
        <>
          <button
            type="button"
            aria-label="Exit Deep Space"
            disabled={busy}
            onClick={() => setExitOpen(true)}
            className="absolute top-4 right-4 inline-flex size-10 items-center justify-center rounded-full text-white opacity-30 transition-opacity hover:opacity-100 disabled:pointer-events-none"
          >
            <X className="size-5" strokeWidth={1.75} />
          </button>

          <div className="flex flex-col items-center gap-16">
            <p className="text-6xl font-light tracking-[0.18em] text-white/40 tabular-nums drop-shadow-[0_0_24px_rgba(255,255,255,0.08)] motion-reduce:drop-shadow-none sm:text-7xl">
              {clock}
            </p>
            <p className="text-[11px] tracking-[0.22em] text-white/20 uppercase">
              Esc to exit
            </p>
          </div>

          {activePartners.length > 0 ? (
            <div
              aria-label="Partners focusing with you"
              className="absolute bottom-8 left-1/2 flex -translate-x-1/2 items-center gap-4"
            >
              {activePartners.map((partner) => (
                <div
                  key={partner.id}
                  className="flex flex-col items-center gap-1.5 opacity-70 grayscale-[35%] transition-all duration-500 hover:opacity-100 hover:grayscale-0 motion-reduce:transition-none"
                >
                  <FocusAvatar
                    avatarUrl={partner.avatarUrl}
                    petSpecies={partner.pet?.species}
                    size="sm"
                    className="bg-white/20 ring-1 ring-white/25"
                  />
                  <span className="max-w-[4.5rem] truncate text-[10px] text-white/55">
                    @{partner.username}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          <AlertDialog open={exitOpen} onOpenChange={setExitOpen}>
            <AlertDialogContent
              overlayClassName="z-[10000]"
              className="z-[10001]"
            >
              <AlertDialogHeader>
                <AlertDialogTitle>Exit Deep Space?</AlertDialogTitle>
                <AlertDialogDescription>
                  Your current session time will be saved, but the timer will
                  stop.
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
                    Keep focusing
                  </Button>
                </AlertDialogCancel>
                <AlertDialogAction asChild>
                  <Button
                    type="button"
                    variant="destructive"
                    size="pill"
                    className="flex-1"
                    disabled={busy}
                    onClick={confirmExit}
                  >
                    Exit
                  </Button>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </div>
  );
}

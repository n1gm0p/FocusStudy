"use client";

import { X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

const HIDE_KEY = "focus-space:hide-welcome";

function subscribeHideFlag(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

function readHideFlag(): boolean {
  return window.localStorage.getItem(HIDE_KEY) === "1";
}

function subscribeMounted(onStoreChange: () => void) {
  queueMicrotask(onStoreChange);
  return () => undefined;
}

/**
 * Shown only for accounts younger than 24h (gated on the server via
 * `eligibleByAge`) until the user dismisses it into localStorage.
 */
export function WelcomeBanner({
  eligibleByAge,
}: {
  createdAt?: Date | string;
  eligibleByAge: boolean;
}) {
  const mounted = useSyncExternalStore(subscribeMounted, () => true, () => false);
  const dismissed = useSyncExternalStore(
    subscribeHideFlag,
    readHideFlag,
    () => true,
  );
  const [hiddenLocally, setHiddenLocally] = useState(false);

  function dismiss() {
    window.localStorage.setItem(HIDE_KEY, "1");
    setHiddenLocally(true);
  }

  if (!eligibleByAge || !mounted || dismissed || hiddenLocally) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label="Welcome to Focus Space"
      className="relative rounded-2xl border border-border bg-muted/40 px-5 py-4"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss welcome"
        className="absolute top-3 right-3 inline-flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" strokeWidth={1.75} />
      </button>

      <div className="pr-8">
        <h2 className="text-sm font-medium tracking-tight">
          Welcome to Focus Space
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Добро пожаловать в Focus Space
        </p>

        <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm leading-relaxed text-muted-foreground md:grid-cols-2">
          <li>
            <span className="text-foreground">Start small:</span> запусти свой
            первый таймер фокуса.
          </li>
          <li>
            <span className="text-foreground">Unlock Squads:</span> держи стрик
            3 дня, чтобы открыть парный фокус (Matchmaking).
          </li>
          <li>
            <span className="text-foreground">Build your Guild:</span> набери 54
            часа глубокой работы, чтобы создавать публичные комнаты.
          </li>
          <li>
            <span className="text-foreground">Share Knowledge:</span> набери 48
            часов фокуса, чтобы создать свой авторский Канал.
          </li>
          <li>
            <span className="text-foreground">Feynman Notes:</span> публикуй
            посты с пометкой «Feynman», чтобы лучше усваивать сложный материал,
            объясняя его другим.
          </li>
          <li>
            <span className="text-foreground">Elite Diary:</span> фокусируйся
            120 минут каждый день, чтобы разблокировать доступ к приватному
            вечернему дневнику.
          </li>
        </ul>
      </div>
    </aside>
  );
}

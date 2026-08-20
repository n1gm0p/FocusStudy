"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type PwaContextValue = {
  updateAvailable: boolean;
  canInstall: boolean;
  applyUpdate: () => void;
  install: () => Promise<void>;
};

const PwaContext = createContext<PwaContextValue>({
  updateAvailable: false,
  canInstall: false,
  applyUpdate: () => undefined,
  install: async () => undefined,
});

export function usePwa(): PwaContextValue {
  return useContext(PwaContext);
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function PwaProvider({ children }: { children: ReactNode }) {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(
    null,
  );
  const [installEvent, setInstallEvent] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    // Dev: never register — Turbopack chunk URLs + cache-first SW can freeze
    // the old CSS/JS. Drop leftover production workers and their caches.
    if (process.env.NODE_ENV !== "production") {
      if (!("serviceWorker" in navigator)) {
        return;
      }

      void (async () => {
        const registrations = await navigator.serviceWorker.getRegistrations();
        const hadController = Boolean(navigator.serviceWorker.controller);

        for (const registration of registrations) {
          await registration.unregister();
        }

        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((key) => caches.delete(key)));
        }

        if (hadController || registrations.length > 0) {
          window.location.reload();
        }
      })();

      return;
    }

    if (!("serviceWorker" in navigator)) {
      return;
    }

    let cancelled = false;
    let registration: ServiceWorkerRegistration | null = null;

    const onUpdateFound = () => {
      const worker = registration?.installing;
      if (!worker) {
        return;
      }

      worker.addEventListener("statechange", () => {
        if (
          worker.state === "installed" &&
          navigator.serviceWorker.controller
        ) {
          setWaitingWorker(worker);
          setUpdateAvailable(true);
        }
      });
    };

    void navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        if (cancelled) {
          return;
        }

        registration = reg;

        if (reg.waiting) {
          setWaitingWorker(reg.waiting);
          setUpdateAvailable(true);
        }

        reg.addEventListener("updatefound", onUpdateFound);

        // Warm focus shells after the SW controls the page.
        void navigator.serviceWorker.ready.then((ready) => {
          ready.active?.postMessage({ type: "WARM_SHELL" });
        });
      })
      .catch(() => {
        // Registration failure must never break the app.
      });

    const onControllerChange = () => {
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange,
    );

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    return () => {
      cancelled = true;
      registration?.removeEventListener("updatefound", onUpdateFound);
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange,
      );
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    waitingWorker?.postMessage({ type: "SKIP_WAITING" });
  }, [waitingWorker]);

  const install = useCallback(async () => {
    if (!installEvent) {
      return;
    }

    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  }, [installEvent]);

  const value = useMemo(
    () => ({
      updateAvailable,
      canInstall: installEvent !== null,
      applyUpdate,
      install,
    }),
    [updateAvailable, installEvent, applyUpdate, install],
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

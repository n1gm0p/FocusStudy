"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useUserSocket } from "@/lib/realtime/use-user-socket";

/**
 * Global inbox listener for ephemeral squad realtime toasts.
 * Mount once per authenticated shell — not inside every useUserSocket caller.
 */
export function PartnerFocusListener() {
  const router = useRouter();

  useUserSocket({
    onPartnerStartedFocus: (payload) => {
      toast.message(
        `${payload?.partnerName || "Your squad partner"} just entered Deep Space.`,
        {
          description: "Don't fall behind. Time to work.",
          icon: "⚔️",
        },
      );
    },
    onSquadDisbanded: () => {
      toast.message("Your partner left. Squad disbanded.");
      router.push("/dashboard");
      router.refresh();
    },
  });

  return null;
}

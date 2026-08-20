"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

export function ResetSuccessToast() {
  const router = useRouter();
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current) {
      return;
    }

    shown.current = true;
    toast.message("Password successfully reset");
    router.replace("/sign-in");
  }, [router]);

  return null;
}

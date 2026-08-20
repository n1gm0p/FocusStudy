import type { Metadata } from "next";

import { FocusSetup } from "@/components/focus/focus-setup";

export const metadata: Metadata = { title: "Focus · Focus Space" };

export default function FocusSetupPage() {
  return <FocusSetup />;
}

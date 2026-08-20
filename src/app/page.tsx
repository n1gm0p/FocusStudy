import Link from "next/link";

import { Hero } from "@/components/marketing/hero";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <main className="flex min-h-full flex-1 flex-col bg-muted/30">
      <div className="mx-auto flex w-full max-w-lg flex-1 flex-col items-center justify-center gap-10 px-6 py-24 text-center sm:max-w-3xl">
        <Hero />
        <div className="flex w-full max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:items-center sm:justify-center">
          <Button size="cta" className="sm:w-auto sm:min-w-44" asChild>
            <Link href="/sign-up">Create account</Link>
          </Button>
          <Button
            size="cta"
            variant="outline"
            className="sm:w-auto sm:min-w-44"
            asChild
          >
            <Link href="/sign-in">Sign in</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}

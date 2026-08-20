import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center gap-8 bg-muted/30 px-6 py-16">
      <Link
        href="/"
        className="font-heading text-lg font-medium tracking-tight"
      >
        Focus Space
      </Link>
      {children}
    </main>
  );
}

import Link from "next/link";

export default function ProfileNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3 px-6 py-16">
      <h1 className="font-heading text-2xl font-medium tracking-tight">
        Not found
      </h1>
      <p className="text-sm text-muted-foreground">
        This profile does not exist.
      </p>
      <Link
        href="/"
        className="mt-4 w-fit text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        Focus Space
      </Link>
    </div>
  );
}

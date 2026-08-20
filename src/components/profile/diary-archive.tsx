import { EmptyState } from "@/components/layout/empty-state";

export type DiaryArchiveItem = {
  id: string;
  localDate: string;
  content: string;
};

/** Format a stored `YYYY-MM-DD` local day without shifting it through the browser zone. */
function formatDiaryDate(localDate: string): string {
  const [year, month, day] = localDate.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const utcNoon = new Date(Date.UTC(year, month - 1, day, 12));

  return utcNoon.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function DiaryArchive({ entries }: { entries: DiaryArchiveItem[] }) {
  if (entries.length === 0) {
    return (
      <EmptyState>
        Your focus diary is empty. Complete 120 minutes of deep work to unlock
        your first entry.
      </EmptyState>
    );
  }

  return (
    <ul>
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="border-b border-border/60 py-6 last:border-b-0"
        >
          <time
            dateTime={entry.localDate}
            className="font-mono text-sm text-muted-foreground"
          >
            {formatDiaryDate(entry.localDate)}
          </time>
          <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap">
            {entry.content}
          </p>
        </li>
      ))}
    </ul>
  );
}

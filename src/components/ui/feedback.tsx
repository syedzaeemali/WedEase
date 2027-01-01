import type { ReactNode } from "react";

type Tone = "neutral" | "good" | "warning" | "bad" | "info";

const badgeTones: Record<Tone, string> = {
  neutral: "bg-gray-100 text-gray-800",
  good: "bg-emerald-100 text-emerald-900",
  warning: "bg-amber-100 text-amber-900",
  bad: "bg-rose-100 text-rose-900",
  info: "bg-blue-100 text-blue-900",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-block shrink-0 rounded-full px-3 py-1 text-xs font-semibold first-letter:uppercase ${badgeTones[tone]}`}>{children}</span>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="rounded-xl bg-surface p-4 text-sm text-gray-600">{children}</p>;
}

export function LoadingState({ children = "Loading…" }: { children?: ReactNode }) {
  return <p role="status" className="text-sm text-gray-600">{children}</p>;
}

type MessagesProps = { error?: string | null; notice?: string | null };

export function Messages({ error, notice }: MessagesProps) {
  return (
    <>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</p>}
    </>
  );
}

/** Shows loading, an error, or the loaded data. */
export function Loaded<T>({ state, children }: { state: { data: T | null; error: string | null }; children: (data: T) => ReactNode }) {
  if (state.error) return <Messages error={state.error} />;
  if (state.data === null) return <LoadingState />;
  return <>{children(state.data)}</>;
}

type Row = { name: string; value: number; note?: string };

/** A bar for each row, scaled to the largest value. The number is always written next to it. */
export function BarList({ rows, format = String, empty }: { rows: Row[]; format?: (value: number) => string; empty: string }) {
  if (rows.length === 0) return <EmptyState>{empty}</EmptyState>;
  const highest = Math.max(...rows.map((row) => row.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={row.name} className="text-sm">
          <div className="flex justify-between gap-3"><span className="first-letter:uppercase">{row.name}{row.note && <span className="text-gray-600"> · {row.note}</span>}</span><b>{format(row.value)}</b></div>
          <div className="mt-1 h-2 rounded-full bg-[#EEE4F3]"><div className="h-full rounded-full bg-brand-accent" style={{ width: `${(Math.max(row.value, 0) / highest) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function Progress({ percent, label }: { percent: number; label: string }) {
  const shown = Math.max(0, Math.min(100, percent));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(shown)} className="h-3 overflow-hidden rounded-full bg-[#EEE4F3]">
      <div className={`h-full rounded-full ${percent > 100 ? "bg-rose-600" : "bg-brand-accent"}`} style={{ width: `${shown}%` }} />
    </div>
  );
}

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

import type { ReactNode } from "react";

type PanelProps = { title: string; children: ReactNode; className?: string };

export function Panel({ title, children, className = "" }: PanelProps) {
  return (
    <section className={`rounded-2xl border border-[#E9DDEF] bg-white p-5 shadow-sm ${className}`}>
      <h3 className="mb-5 text-xl font-bold text-[#51265F]">{title}</h3>
      {children}
    </section>
  );
}

type MetricCardProps = { label: string; value: string | number; icon: string; tone: string; };

export function MetricCard({ label, value, icon, tone }: MetricCardProps) {
  return (
    <article className="rounded-2xl border border-white p-5 shadow-sm" style={{ backgroundColor: tone }}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-gray-600">{label}</p>
          <p className="mt-2 text-xl font-bold text-[#51265F]">{value}</p>
        </div>
        <span aria-hidden="true" className="text-3xl text-[#8951A3]">{icon}</span>
      </div>
    </article>
  );
}
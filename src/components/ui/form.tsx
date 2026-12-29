import type { ReactNode } from "react";

export const inputClass = "w-full rounded-xl border border-[#D9C8E2] bg-white p-3 text-sm font-normal text-ink";

type FieldProps = { label: string; children: ReactNode; hint?: string; className?: string };

/** The label wraps its control, so the two stay linked without IDs. */
export function Field({ label, children, hint, className = "" }: FieldProps) {
  return (
    <label className={`grid content-start gap-1 text-sm font-medium ${className}`}>
      {label}
      {children}
      {hint && <span className="text-xs font-normal text-gray-600">{hint}</span>}
    </label>
  );
}

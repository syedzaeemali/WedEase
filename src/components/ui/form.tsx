"use client";

import { useState, type ComponentProps, type FormEvent, type ReactNode } from "react";

export const inputClass = "w-full min-w-0 rounded-xl border border-[#D9C8E2] bg-white p-3 text-sm font-normal text-ink";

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

type Shared = { label: string; hint?: string; className?: string; value: string; onChange: (value: string) => void };

/** Text, number, date, time and email inputs. Numbers stay text while typing, so a field can be empty. */
export function TextField({ label, hint, className, onChange, ...input }: Shared & Omit<ComponentProps<"input">, keyof Shared>) {
  return <Field label={label} hint={hint} className={className}><input {...input} onChange={(event) => onChange(event.target.value)} className={inputClass} /></Field>;
}

export function TextArea({ label, hint, className, onChange, rows = 3, ...input }: Shared & Omit<ComponentProps<"textarea">, keyof Shared>) {
  return <Field label={label} hint={hint} className={className}><textarea rows={rows} {...input} onChange={(event) => onChange(event.target.value)} className={inputClass} /></Field>;
}

export type Option = string | { value: string; label: string };

export function SelectField({ label, hint, className, onChange, options, ...input }: Shared & { options: readonly Option[] } & Omit<ComponentProps<"select">, keyof Shared>) {
  return (
    <Field label={label} hint={hint} className={className}>
      <select {...input} onChange={(event) => onChange(event.target.value)} className={inputClass}>
        {options.map((option) => {
          const { value, label: text } = typeof option === "string" ? { value: option, label: option } : option;
          return <option key={value} value={value}>{text}</option>;
        })}
      </select>
    </Field>
  );
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 accent-brand-accent" />{label}
    </label>
  );
}

/** Keeps a form's values and runs its submit without reloading the page. */
export function useForm<T extends object>(initial: T) {
  const [values, setValues] = useState(initial);
  const set = <K extends keyof T>(key: K) => (value: T[K]) => setValues((current) => ({ ...current, [key]: value }));
  const onSubmit = (submit: () => void | Promise<unknown>) => (event: FormEvent) => { event.preventDefault(); void submit(); };
  return { values, set, setValues, onSubmit };
}

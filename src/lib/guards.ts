export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A field is checked by type name, or against a list of allowed values. A "?" means null is allowed too. */
type FieldRule = "string" | "string?" | "amount" | "amount?" | "boolean" | "list" | readonly string[];

function matches(value: unknown, rule: FieldRule): boolean {
  if (typeof rule !== "string") return rule.includes(value as string);
  if (rule.endsWith("?")) return value === null || matches(value, rule.slice(0, -1) as FieldRule);
  if (rule === "list") return Array.isArray(value);
  if (rule === "amount") return typeof value === "number" && Number.isFinite(value) && value >= 0;
  return typeof value === rule;
}

/** Builds the check that a repository runs on saved JSON before trusting it. */
export function shape<T extends { id: string }>(rules: { [K in keyof T]: FieldRule }): (value: unknown) => value is T {
  const entries = Object.entries(rules) as [string, FieldRule][];
  return (value: unknown): value is T => isRecord(value) && entries.every(([key, rule]) => matches(value[key], rule));
}

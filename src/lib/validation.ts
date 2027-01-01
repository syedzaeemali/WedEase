import { isIsoDate } from "./dates.ts";
import { ValidationError } from "./errors.ts";

export { ValidationError } from "./errors.ts";

export function limitedText(value: string, label: string, maxLength: number): string {
  const normalized = value.trim();
  if (normalized.length > maxLength) throw new ValidationError(`${label} must be ${maxLength} characters or fewer.`);
  return normalized;
}

export function requiredText(value: string, label: string, maxLength: number): string {
  const normalized = limitedText(value, label, maxLength);
  if (!normalized) throw new ValidationError(`${label} is required.`);
  return normalized;
}

export function validEmail(value: string): string {
  const email = requiredText(value, "Email", 254);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError("Enter a valid email address.");
  return email;
}

export function validPhone(value: string): string {
  const phone = requiredText(value, "Phone number", 20);
  const digits = phone.replace(/\D/g, "").length;
  if (!/^\+?[\d\s()-]+$/.test(phone) || digits < 7 || digits > 15) throw new ValidationError("Enter a valid phone number.");
  return phone;
}

export function validDate(value: string, label: string): string {
  if (!isIsoDate(value)) throw new ValidationError(`${label} must be a valid date.`);
  return value;
}

export function wholeNumber(value: number, label: string, minimum: number, maximum = 1_000_000_000): number {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new ValidationError(`${label} must be a whole number of ${minimum} or more.`);
  }
  if (value > maximum) throw new ValidationError(`${label} cannot be more than ${maximum.toLocaleString("en-PK")}.`);
  return value;
}

export function oneOf<T extends string>(value: T, allowed: readonly T[], label: string): T {
  if (!allowed.includes(value)) throw new ValidationError(`Choose a valid ${label}.`);
  return value;
}

const maxImageLength = 400_000;

/** Images are kept as small data URLs because the app has no file server. */
export function optionalImage(value: string | null): string | null {
  if (!value) return null;
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(value)) throw new ValidationError("Use a PNG, JPEG or WebP image.");
  if (value.length > maxImageLength) throw new ValidationError("The image must be smaller than 300 KB.");
  return value;
}

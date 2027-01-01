import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "danger";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand-hover",
  secondary: "border border-[#B68AD0] bg-white text-brand hover:bg-brand-soft",
  danger: "border border-rose-200 bg-white text-rose-700 hover:bg-rose-50",
};

/** Also used by links that should look like buttons. */
export function buttonClass(variant: ButtonVariant = "primary", small = false): string {
  return `inline-block rounded-xl font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${small ? "px-3 py-2 text-xs" : "px-5 py-3 text-sm"} ${variants[variant]}`;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; small?: boolean };

export function Button({ variant = "primary", small = false, type = "button", className = "", ...props }: ButtonProps) {
  return <button type={type} className={`${buttonClass(variant, small)} ${className}`} {...props} />;
}

/** For actions that cannot be undone. */
export function ConfirmButton({ question, onConfirm, variant = "danger", ...props }: Omit<ButtonProps, "onClick"> & { question: string; onConfirm: () => void }) {
  return <Button variant={variant} {...props} onClick={() => { if (window.confirm(question)) onConfirm(); }} />;
}

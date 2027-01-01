"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { useAuth } from "../auth-context";
import { roleHome } from "../../../domain/auth";

const demoAccounts = [
  { label: "Couple", email: "couple-ayesha@wedease.example" },
  { label: "Vendor", email: "wildflower@wedease.example" },
  { label: "Planner", email: "planner-sana@wedease.example" },
  { label: "Admin", email: "admin@wedease.example" },
];

export function LoginForm() {
  const { identity, signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A signed-in user goes to their own portal.
  useEffect(() => {
    if (identity) router.replace(roleHome[identity.role]);
  }, [identity, router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Sign-in failed.");
    } finally {
      // The page can stay alive in the background, so the password is never left in the form.
      setPassword("");
      setIsBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <Messages error={error} />
      <Field label="Email">
        <input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
      </Field>
      <Field label="Password">
        <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />
      </Field>
      <Button type="submit" disabled={isBusy} className="w-full">{isBusy ? "Signing in…" : "Sign in"}</Button>
      <p className="text-sm">New here? <Link href="/register" className="font-bold text-brand-accent">Create an account</Link></p>
      <div className="border-t border-line pt-4">
        <p className="text-xs text-gray-600">Demo accounts: pick a role to fill in its email. The demo password is in the project README.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {demoAccounts.map((account) => (
            <Button key={account.email} variant="secondary" small onClick={() => setEmail(account.email)}>{account.label}</Button>
          ))}
        </div>
      </div>
    </form>
  );
}

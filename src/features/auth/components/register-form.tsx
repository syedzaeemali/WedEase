"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Messages } from "@/components/ui/feedback";
import { SelectField, TextArea, TextField, useForm } from "@/components/ui/form";
import { registrationService } from "@/composition/services";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";

const blank = { name: "", email: "", password: "", businessName: "", ownerName: "", phone: "", category: "", city: "", description: "" };

export function RegisterForm() {
  const [role, setRole] = useState<"couple" | "vendor">("couple");
  const { values, set, setValues, onSubmit } = useForm(blank);
  const load = useCallback(() => registrationService.listCategories(), []);
  const { data: categories } = useLiveData(load);
  const action = useAction();

  const submit = onSubmit(async () => {
    const done = role === "couple"
      ? await action.run(() => registrationService.registerCouple(values), "Your account is ready. You can sign in now.")
      : await action.run(() => registrationService.registerVendor(values), "Thank you. An admin will review your registration. You can sign in after it is approved.");
    if (done) setValues(blank);
  });

  return (
    <form onSubmit={submit} className="space-y-4">
      <div role="group" aria-label="Account type" className="flex gap-2">
        <Button small variant={role === "couple" ? "primary" : "secondary"} aria-pressed={role === "couple"} onClick={() => setRole("couple")}>We are a couple</Button>
        <Button small variant={role === "vendor" ? "primary" : "secondary"} aria-pressed={role === "vendor"} onClick={() => setRole("vendor")}>I am a vendor</Button>
      </div>
      <Messages error={action.error} notice={action.notice} />
      {action.notice && <Link href="/login" className={buttonClass("secondary")}>Go to sign in</Link>}
      {role === "couple" ? <TextField label="Your names" placeholder="For example, Zoya & Saad" required value={values.name} onChange={set("name")} /> : (
        <>
          <TextField label="Business name" required value={values.businessName} onChange={set("businessName")} />
          <TextField label="Owner name" required value={values.ownerName} onChange={set("ownerName")} />
          <TextField label="Phone" type="tel" required value={values.phone} onChange={set("phone")} />
          <SelectField label="Category" required value={values.category} onChange={set("category")} options={[{ value: "", label: "Choose a category" }, ...(categories ?? [])]} />
          <TextField label="City" required value={values.city} onChange={set("city")} />
          <TextArea label="About your business (optional)" value={values.description} onChange={set("description")} />
        </>
      )}
      <TextField label="Email" type="email" autoComplete="username" required value={values.email} onChange={set("email")} />
      <TextField label="Password" type="password" autoComplete="new-password" minLength={8} hint="At least 8 characters. Use one made up for this demo." required value={values.password} onChange={set("password")} />
      <Button type="submit" disabled={action.isBusy} className="w-full">{action.isBusy ? "Creating…" : "Create account"}</Button>
      <p className="text-sm">Already registered? <Link href="/login" className="font-bold text-brand-accent">Sign in</Link></p>
    </form>
  );
}

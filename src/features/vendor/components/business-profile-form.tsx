"use client";

import { useState, type FormEvent } from "react";
import { Panel } from "@/components/ui/panel";
import { vendorCategories, type VendorCategory, type VendorProfile } from "../model";

type BusinessProfileFormProps = {
  profile: VendorProfile;
  isBusy: boolean;
  onSave: (profile: VendorProfile) => Promise<boolean>;
};

const fieldClass = "rounded-xl border border-[#E5D8ED] bg-white p-3 font-normal";

export function BusinessProfileForm({ profile, isBusy, onSave }: BusinessProfileFormProps) {
  const [draft, setDraft] = useState(profile);
  const [saved, setSaved] = useState(false);

  function update(changes: Partial<VendorProfile>) {
    setDraft({ ...draft, ...changes });
    setSaved(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(await onSave(draft));
  }

  return (
    <Panel title="Business profile">
      <form onSubmit={(event) => void submit(event)} className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">Business name
          <input required maxLength={120} value={draft.businessName} onChange={(event) => update({ businessName: event.target.value })} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm font-medium">Category
          <select value={draft.category} onChange={(event) => update({ category: event.target.value as VendorCategory })} className={fieldClass}>
            {vendorCategories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">City
          <input required maxLength={80} value={draft.city} onChange={(event) => update({ city: event.target.value })} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm font-medium">Phone number
          <input required type="tel" maxLength={20} value={draft.phone} onChange={(event) => update({ phone: event.target.value })} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm font-medium md:col-span-2">Email
          <input required type="email" maxLength={254} value={draft.email} onChange={(event) => update({ email: event.target.value })} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm font-medium md:col-span-2">Description (optional)
          <textarea rows={4} maxLength={600} value={draft.description} onChange={(event) => update({ description: event.target.value })} className={`${fieldClass} resize-y`} />
        </label>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <button disabled={isBusy} className="rounded-xl bg-[#51265F] px-5 py-3 text-sm font-semibold text-white hover:bg-[#673178] disabled:cursor-wait disabled:opacity-60">
            {isBusy ? "Saving…" : "Save profile"}
          </button>
          {saved && <span role="status" className="text-sm font-medium text-emerald-700">Profile saved.</span>}
        </div>
      </form>
    </Panel>
  );
}

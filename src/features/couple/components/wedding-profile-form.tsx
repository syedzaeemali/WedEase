"use client";

import { useState, type FormEvent } from "react";
import type { WeddingProfile } from "../model";

type WeddingProfileFormProps = {
  profile: WeddingProfile;
  onSave: (profile: WeddingProfile) => Promise<boolean>;
};

export function WeddingProfileForm({ profile, onSave }: WeddingProfileFormProps) {
  const [draft, setDraft] = useState(profile);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    await onSave(draft);
    setSaving(false);
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-[#E9DDEF] bg-white p-6 shadow-sm">
      <h3 className="text-xl font-bold text-[#51265F]">Wedding profile</h3>
      <p className="mt-2 text-sm text-gray-500">Keep the main wedding details in one place.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">Wedding name
          <input required value={draft.weddingName} onChange={(event) => setDraft({ ...draft, weddingName: event.target.value })} className="rounded-xl border p-3" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Couple names
          <input required value={draft.coupleNames} onChange={(event) => setDraft({ ...draft, coupleNames: event.target.value })} className="rounded-xl border p-3" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Wedding date
          <input required type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} className="rounded-xl border p-3" />
        </label>
        <label className="grid gap-1 text-sm font-medium">Venue
          <input required value={draft.venue} onChange={(event) => setDraft({ ...draft, venue: event.target.value })} className="rounded-xl border p-3" />
        </label>
        <label className="grid gap-1 text-sm font-medium sm:col-span-2">City
          <input required value={draft.city} onChange={(event) => setDraft({ ...draft, city: event.target.value })} className="rounded-xl border p-3" />
        </label>
      </div>
      <button disabled={saving} className="mt-5 rounded-xl bg-[#51265F] px-5 py-3 font-semibold text-white disabled:opacity-60">
        {saving ? "Saving…" : "Save wedding details"}
      </button>
    </form>
  );
}
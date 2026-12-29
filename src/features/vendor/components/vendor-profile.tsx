"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { vendorCategories, type VendorCategory, type VendorProfile, type VendorProfileInput } from "../model";
import { useVendorPortal } from "../use-vendor-portal";

const sources = [repositories.vendors];

export function VendorProfileView() {
  const portal = useVendorPortal();
  const load = useCallback(() => portal.profile.getProfile(), [portal]);
  const { data: profile, error } = useLiveData(load, sources);
  const action = useAction();
  const [isEditing, setIsEditing] = useState(false);

  async function save(input: VendorProfileInput) {
    if (await action.run(() => portal.profile.updateProfile(input), "Profile saved.")) setIsEditing(false);
  }

  if (error) return <Messages error={error} />;
  if (!profile) return <LoadingState />;
  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title="Business profile">
        {isEditing
          ? <ProfileForm profile={profile} isBusy={action.isBusy} onSave={save} onCancel={() => setIsEditing(false)} />
          : <ProfileDetails profile={profile} onEdit={() => setIsEditing(true)} />}
      </Panel>
    </>
  );
}

function ProfileDetails({ profile, onEdit }: { profile: VendorProfile; onEdit: () => void }) {
  return (
    <div className="flex flex-wrap items-start gap-6">
      <figure className="text-center">
        <div aria-hidden="true" className="grid h-24 w-24 place-items-center rounded-2xl bg-brand-soft font-serif text-4xl font-bold text-brand">{profile.businessName[0]}</div>
        <figcaption className="mt-2 text-xs text-gray-600">Placeholder image</figcaption>
      </figure>
      <div className="min-w-0 flex-1">
        <dl className="grid gap-4 text-sm sm:grid-cols-2 [&_dd]:mt-1 [&_dd]:break-words [&_dd]:font-medium [&_dt]:text-xs [&_dt]:text-gray-600">
          <div><dt>Business name</dt><dd>{profile.businessName}</dd></div>
          <div><dt>Owner name</dt><dd>{profile.ownerName}</dd></div>
          <div><dt>Email</dt><dd>{profile.email}</dd></div>
          <div><dt>Phone</dt><dd>{profile.phone}</dd></div>
          <div><dt>Category</dt><dd>{profile.category}</dd></div>
          <div><dt>Location</dt><dd>{profile.city}</dd></div>
          <div className="sm:col-span-2"><dt>Business description</dt><dd>{profile.description || "No description yet."}</dd></div>
        </dl>
        <p className="mt-4 text-xs text-gray-600">Couples do not see your owner name, email or phone.</p>
        <Button className="mt-5" onClick={onEdit}>Edit profile</Button>
      </div>
    </div>
  );
}

type ProfileFormProps = { profile: VendorProfile; isBusy: boolean; onSave: (input: VendorProfileInput) => Promise<void>; onCancel: () => void };

function ProfileForm({ profile, isBusy, onSave, onCancel }: ProfileFormProps) {
  const [draft, setDraft] = useState<VendorProfileInput>(profile);
  const update = (changes: Partial<VendorProfileInput>) => setDraft((current) => ({ ...current, ...changes }));

  return (
    <form onSubmit={(event: FormEvent) => { event.preventDefault(); void onSave(draft); }} className="grid gap-4 md:grid-cols-2">
      <Field label="Business name"><input required maxLength={120} value={draft.businessName} onChange={(event) => update({ businessName: event.target.value })} className={inputClass} /></Field>
      <Field label="Owner name"><input required maxLength={120} value={draft.ownerName} onChange={(event) => update({ ownerName: event.target.value })} className={inputClass} /></Field>
      <Field label="Email"><input required type="email" maxLength={254} value={draft.email} onChange={(event) => update({ email: event.target.value })} className={inputClass} /></Field>
      <Field label="Phone"><input required type="tel" maxLength={20} value={draft.phone} onChange={(event) => update({ phone: event.target.value })} className={inputClass} /></Field>
      <Field label="Category">
        <select value={draft.category} onChange={(event) => update({ category: event.target.value as VendorCategory })} className={inputClass}>
          {vendorCategories.map((category) => <option key={category}>{category}</option>)}
        </select>
      </Field>
      <Field label="Location (city)"><input required maxLength={80} value={draft.city} onChange={(event) => update({ city: event.target.value })} className={inputClass} /></Field>
      <Field label="Business description (optional)" className="md:col-span-2"><textarea rows={4} maxLength={600} value={draft.description} onChange={(event) => update({ description: event.target.value })} className={inputClass} /></Field>
      <div className="flex flex-wrap gap-3 md:col-span-2">
        <Button type="submit" disabled={isBusy}>{isBusy ? "Saving…" : "Save"}</Button>
        <Button variant="secondary" disabled={isBusy} onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

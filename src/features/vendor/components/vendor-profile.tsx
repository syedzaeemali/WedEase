"use client";

import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Loaded, Messages } from "@/components/ui/feedback";
import { SelectField, TextArea, TextField, useForm } from "@/components/ui/form";
import { ImageField } from "@/components/ui/image";
import { Panel } from "@/components/ui/panel";
import type { VendorProfile } from "@/domain/vendor";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useVendor } from "../vendor-context";

export function VendorProfileView() {
  const { profile } = useVendor();
  const load = useCallback(async () => {
    const [vendor, categories] = await Promise.all([profile.getProfile(), profile.listCategories()]);
    return { vendor, categories };
  }, [profile]);
  const state = useLiveData(load);
  return <Panel title="Business profile"><Loaded state={state}>{({ vendor, categories }) => <ProfileForm vendor={vendor} categories={categories} />}</Loaded></Panel>;
}

function ProfileForm({ vendor, categories }: { vendor: VendorProfile; categories: string[] }) {
  const { profile } = useVendor();
  const action = useAction();
  const { businessName, ownerName, email, phone, category, city, description, image } = vendor;
  const { values, set, onSubmit } = useForm({ businessName, ownerName, email, phone, category, city, description, image });
  return (
    <form onSubmit={onSubmit(() => action.run(() => profile.updateProfile(values), "Profile saved."))} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><Messages error={action.error} notice={action.notice} /></div>
      <TextField label="Business name" required value={values.businessName} onChange={set("businessName")} />
      <SelectField label="Category" value={values.category} onChange={set("category")} options={[...new Set([category, ...categories])]} />
      <TextField label="City" required value={values.city} onChange={set("city")} />
      <TextField label="Owner name" hint="Couples do not see this." required value={values.ownerName} onChange={set("ownerName")} />
      <TextField label="Contact email" type="email" hint="Couples do not see this." required value={values.email} onChange={set("email")} />
      <TextField label="Phone" type="tel" hint="Couples do not see this." required value={values.phone} onChange={set("phone")} />
      <TextArea label="About your business" maxLength={600} value={values.description} onChange={set("description")} />
      <ImageField label="Business image" value={values.image} onChange={set("image")} />
      <div><Button type="submit" disabled={action.isBusy}>Save profile</Button></div>
    </form>
  );
}

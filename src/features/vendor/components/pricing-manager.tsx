"use client";

import { useCallback, useState } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { CheckField, SelectField, TextArea, TextField, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import type { PricingPackage, VendorTerms } from "@/domain/vendor";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { formatMoney } from "@/lib/money";
import { useVendor } from "../vendor-context";

export function PricingManager() {
  const { catalog, profile } = useVendor();
  const load = useCallback(async () => {
    const [packages, services, terms] = await Promise.all([catalog.listPackages(), catalog.listServices(), profile.getProfile()]);
    return { packages, services, terms };
  }, [catalog, profile]);
  const state = useLiveData(load);
  return (
    <Loaded state={state}>{({ packages, services, terms }) => (
      <>
        <TermsForm terms={terms} />
        {services.length === 0 ? <EmptyState>Add a service first. Every package belongs to one.</EmptyState> : <PackageSection packages={packages} services={services} />}
      </>
    )}</Loaded>
  );
}

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function TermsForm({ terms }: { terms: VendorTerms }) {
  const { profile } = useVendor();
  const action = useAction();
  const { values, set, onSubmit } = useForm({
    peakMonths: terms.peakMonths, peak: String(terms.peakSurchargePercent), tax: String(terms.taxPercent), deposit: String(terms.depositPercent),
    tiers: terms.refundTiers.map((tier) => ({ daysBefore: String(tier.daysBefore), refundPercent: String(tier.refundPercent) })),
  });
  const setTier = (index: number, changes: Partial<(typeof values.tiers)[number]>) => set("tiers")(values.tiers.map((tier, position) => position === index ? { ...tier, ...changes } : tier));
  const submit = onSubmit(() => action.run(() => profile.updateTerms({
    peakMonths: values.peakMonths, peakSurchargePercent: Number(values.peak), taxPercent: Number(values.tax), depositPercent: Number(values.deposit),
    refundTiers: values.tiers.map((tier) => ({ daysBefore: Number(tier.daysBefore), refundPercent: Number(tier.refundPercent) })),
  }), "Price and refund rules saved."));

  return (
    <Panel title="Price and refund rules">
      <form onSubmit={submit} className="space-y-5">
        <Messages error={action.error} notice={action.notice} />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Peak-season surcharge (%)" type="number" min={0} max={100} required value={values.peak} onChange={set("peak")} />
          <TextField label="Tax (%)" type="number" min={0} max={50} required value={values.tax} onChange={set("tax")} />
          <TextField label="Deposit (%)" type="number" min={5} max={100} required value={values.deposit} onChange={set("deposit")} />
        </div>
        <fieldset><legend className="mb-2 text-sm font-medium">Peak months</legend><div className="flex flex-wrap gap-4">{months.map((name, index) => (
          <CheckField key={name} label={name} checked={values.peakMonths.includes(index + 1)} onChange={(checked) => set("peakMonths")(checked ? [...values.peakMonths, index + 1] : values.peakMonths.filter((month) => month !== index + 1))} />
        ))}</div></fieldset>
        <fieldset className="space-y-3"><legend className="mb-2 text-sm font-medium">If a couple cancels</legend>
          {values.tiers.length === 0 && <EmptyState>No refund at any time.</EmptyState>}
          {values.tiers.map((tier, index) => (
            <div key={index} className="flex flex-wrap items-end gap-3">
              <TextField label="Days before the event, or more" type="number" min={0} required value={tier.daysBefore} onChange={(daysBefore) => setTier(index, { daysBefore })} />
              <TextField label="Money back (%)" type="number" min={0} max={100} required value={tier.refundPercent} onChange={(refundPercent) => setTier(index, { refundPercent })} />
              <Button small variant="secondary" onClick={() => set("tiers")(values.tiers.filter((_, position) => position !== index))}>Remove</Button>
            </div>
          ))}
          <Button small variant="secondary" onClick={() => set("tiers")([...values.tiers, { daysBefore: "", refundPercent: "" }])}>Add a rule</Button>
        </fieldset>
        <Button type="submit" disabled={action.isBusy}>Save rules</Button>
      </form>
    </Panel>
  );
}

const blank = { serviceId: "", name: "", description: "", price: "", duration: "", features: "" };

function PackageSection({ packages, services }: { packages: PricingPackage[]; services: { id: string; name: string }[] }) {
  const { catalog } = useVendor();
  const action = useAction();
  const { values, set, setValues, onSubmit } = useForm(blank);
  const [editing, setEditing] = useState<PricingPackage | null>(null);
  const reset = () => { setEditing(null); setValues(blank); };
  const submit = onSubmit(async () => {
    const input = { ...values, price: Number(values.price), features: values.features.split("\n") };
    if (await action.run(() => catalog.savePackage(input, editing?.id), editing ? "Package updated." : "Package added.")) reset();
  });
  return (
    <>
      <Panel title={editing ? `Edit ${editing.name}` : "Add a package"}>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Messages error={action.error} notice={action.notice} /></div>
          <SelectField label="Service" required value={values.serviceId} onChange={set("serviceId")} options={[{ value: "", label: "Choose a service" }, ...services.map((service) => ({ value: service.id, label: service.name }))]} />
          <TextField label="Package name" required maxLength={120} value={values.name} onChange={set("name")} />
          <TextField label="Price (Rs.)" type="number" min={1} required value={values.price} onChange={set("price")} />
          <TextField label="Duration" required maxLength={60} placeholder="For example, 4 hours" value={values.duration} onChange={set("duration")} />
          <TextArea label="What is included, one per line" required value={values.features} onChange={set("features")} />
          <TextArea label="Description (optional)" maxLength={400} value={values.description} onChange={set("description")} />
          <div className="flex gap-3"><Button type="submit" disabled={action.isBusy}>{editing ? "Save package" : "Add package"}</Button>{editing && <Button variant="secondary" onClick={reset}>Cancel edit</Button>}</div>
        </form>
      </Panel>
      <Panel title="Your packages">
        {packages.length === 0 ? <EmptyState>No packages yet.</EmptyState> : <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{packages.map((item) => (
          <li key={item.id} className="flex flex-col rounded-xl border border-line p-4 text-sm">
            <h3 className="font-bold text-brand">{item.name}</h3><p className="text-xs text-gray-600">{services.find((service) => service.id === item.serviceId)?.name} · {item.duration}</p>
            <p className="mt-2 text-lg font-bold">{formatMoney(item.price)}</p><ul className="my-3 list-inside list-disc">{item.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
            <div className="mt-auto flex gap-2">
              <Button small variant="secondary" aria-label={`Edit package ${item.name}`} onClick={() => { setEditing(item); setValues({ serviceId: item.serviceId, name: item.name, description: item.description, price: String(item.price), duration: item.duration, features: item.features.join("\n") }); }}>Edit</Button>
              <ConfirmButton small disabled={action.isBusy} aria-label={`Delete package ${item.name}`} question={`Delete package "${item.name}"?`} onConfirm={() => void action.run(() => catalog.deletePackage(item.id), "Package deleted.").then((done) => { if (done && editing?.id === item.id) reset(); })}>Delete</ConfirmButton>
            </div>
          </li>
        ))}</ul>}
      </Panel>
    </>
  );
}

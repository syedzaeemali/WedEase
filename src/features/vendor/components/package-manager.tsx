"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Badge, EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { formatMoney } from "@/lib/money";
import type { PricingPackage } from "../model";
import { useVendorPortal } from "../use-vendor-portal";

const sources = [repositories.packages, repositories.services];
const blankPackage = { serviceId: "", name: "", description: "", price: "", duration: "", features: "" };

export function PackageManager() {
  const portal = useVendorPortal();
  const load = useCallback(async () => {
    const [packages, services] = await Promise.all([portal.packages.list(), portal.services.list()]);
    return { packages, services };
  }, [portal]);
  const { data, error } = useLiveData(load, sources);
  const action = useAction();
  const [draft, setDraft] = useState(blankPackage);
  const [editing, setEditing] = useState<PricingPackage | null>(null);
  const update = (changes: Partial<typeof blankPackage>) => setDraft((current) => ({ ...current, ...changes }));

  function edit(item: PricingPackage) {
    setEditing(item);
    setDraft({ serviceId: item.serviceId, name: item.name, description: item.description, price: String(item.price), duration: item.duration, features: item.features.join("\n") });
  }

  function reset() {
    setEditing(null);
    setDraft(blankPackage);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const input = { ...draft, price: Number(draft.price), features: draft.features.split("\n") };
    const saved = await action.run(
      () => editing ? portal.packages.update(editing.id, input) : portal.packages.create(input),
      editing ? "Package updated." : "Package added.",
    );
    if (saved) reset();
  }

  async function remove(item: PricingPackage) {
    if (!window.confirm(`Delete package "${item.name}"? This cannot be undone.`)) return;
    if (await action.run(() => portal.packages.delete(item.id), "Package deleted.") && editing?.id === item.id) reset();
  }

  if (error) return <Messages error={error} />;
  if (!data) return <LoadingState />;
  if (data.services.length === 0) {
    return (
      <Panel title="Pricing & packages">
        <EmptyState>Every package belongs to a service, so add a service first.</EmptyState>
        <Link href="/vendor/services" className={`${buttonClass()} mt-4`}>Add a service</Link>
      </Panel>
    );
  }
  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title={editing ? `Edit ${editing.name}` : "Add a package"}>
        <form onSubmit={(event) => void submit(event)} className="grid gap-4 sm:grid-cols-2">
          <Field label="Service">
            <select required value={draft.serviceId} onChange={(event) => update({ serviceId: event.target.value })} className={inputClass}>
              <option value="">Choose a service</option>
              {data.services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
            </select>
          </Field>
          <Field label="Package name"><input required maxLength={120} value={draft.name} onChange={(event) => update({ name: event.target.value })} className={inputClass} /></Field>
          <Field label="Total price (Rs.)"><input required type="number" min={0} step={1} value={draft.price} onChange={(event) => update({ price: event.target.value })} className={inputClass} /></Field>
          <Field label="Duration"><input required maxLength={60} placeholder="For example, 4 hours" value={draft.duration} onChange={(event) => update({ duration: event.target.value })} className={inputClass} /></Field>
          <Field label="Included features" hint="One feature per line"><textarea required rows={4} value={draft.features} onChange={(event) => update({ features: event.target.value })} className={inputClass} /></Field>
          <Field label="Description (optional)"><textarea rows={4} maxLength={400} value={draft.description} onChange={(event) => update({ description: event.target.value })} className={inputClass} /></Field>
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <Button type="submit" disabled={action.isBusy}>{editing ? "Save package" : "Add package"}</Button>
            {editing && <Button variant="secondary" onClick={reset}>Cancel edit</Button>}
          </div>
        </form>
      </Panel>
      <Panel title="Your packages">
        {data.packages.length === 0 ? <EmptyState>No packages yet. Add one above.</EmptyState> : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.packages.map((item) => {
              const service = data.services.find((candidate) => candidate.id === item.serviceId);
              return (
                <li key={item.id} className="flex flex-col rounded-xl border border-line p-4">
                  <h3 className="break-words font-bold text-brand">{item.name}</h3>
                  <p className="text-xs text-gray-600">{service?.name} · {item.duration}</p>
                  {!service?.available && <p className="mt-2"><Badge tone="warning">Service unavailable: not bookable</Badge></p>}
                  <p className="mt-2 text-lg font-bold">{formatMoney(item.price)}</p>
                  {item.description && <p className="mt-1 break-words text-sm text-gray-600">{item.description}</p>}
                  <ul className="mt-3 list-inside list-disc text-sm">{item.features.map((feature, index) => <li key={index}>{feature}</li>)}</ul>
                  <div className="mt-auto flex gap-2 pt-4">
                    <Button small variant="secondary" disabled={action.isBusy} aria-label={`Edit package ${item.name}`} onClick={() => edit(item)}>Edit</Button>
                    <Button small variant="danger" disabled={action.isBusy} aria-label={`Delete package ${item.name}`} onClick={() => void remove(item)}>Delete</Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}

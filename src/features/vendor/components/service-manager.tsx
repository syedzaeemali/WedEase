"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { formatMoney } from "@/lib/money";
import { pricingUnits, vendorCategories, type PricingUnit, type VendorCategory, type VendorService } from "../model";
import { useVendorPortal } from "../use-vendor-portal";

const sources = [repositories.services];
// Price stays text while typing so the field can be empty instead of snapping to 0.
const blankService = { name: "", category: "Venue" as VendorCategory, description: "", price: "", unit: "per event" as PricingUnit };

export function ServiceManager() {
  const portal = useVendorPortal();
  const load = useCallback(() => portal.services.list(), [portal]);
  const { data: services, error } = useLiveData(load, sources);
  const action = useAction();
  const [draft, setDraft] = useState(blankService);
  const [editing, setEditing] = useState<VendorService | null>(null);
  const update = (changes: Partial<typeof blankService>) => setDraft((current) => ({ ...current, ...changes }));

  function edit(service: VendorService) {
    setEditing(service);
    setDraft({ name: service.name, category: service.category, description: service.description, price: String(service.startingPrice), unit: service.unit });
  }

  function reset() {
    setEditing(null);
    setDraft(blankService);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { price, ...rest } = draft;
    // Availability is changed only by its own button, so an edit keeps the current value.
    const available = services?.find((service) => service.id === editing?.id)?.available ?? true;
    const input = { ...rest, startingPrice: Number(price), available };
    const saved = await action.run(
      () => editing ? portal.services.update(editing.id, input) : portal.services.create(input),
      editing ? "Service updated." : "Service added.",
    );
    if (saved) reset();
  }

  async function remove(service: VendorService) {
    if (!window.confirm(`Delete "${service.name}"? This cannot be undone.`)) return;
    if (await action.run(() => portal.services.delete(service.id), "Service deleted.") && editing?.id === service.id) reset();
  }

  return (
    <>
      <Messages error={error ?? action.error} notice={action.notice} />
      <Panel title={editing ? `Edit ${editing.name}` : "Add a service"}>
        <form onSubmit={(event) => void submit(event)} className="grid gap-4 sm:grid-cols-2">
          <Field label="Service name"><input required maxLength={120} value={draft.name} onChange={(event) => update({ name: event.target.value })} className={inputClass} /></Field>
          <Field label="Category">
            <select value={draft.category} onChange={(event) => update({ category: event.target.value as VendorCategory })} className={inputClass}>
              {vendorCategories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </Field>
          <Field label="Starting price (Rs.)"><input required type="number" min={1} step={1} value={draft.price} onChange={(event) => update({ price: event.target.value })} className={inputClass} /></Field>
          <Field label="Charged">
            <select value={draft.unit} onChange={(event) => update({ unit: event.target.value as PricingUnit })} className={inputClass}>
              {pricingUnits.map((unit) => <option key={unit}>{unit}</option>)}
            </select>
          </Field>
          <Field label="Description (optional)" className="sm:col-span-2"><textarea rows={2} maxLength={400} value={draft.description} onChange={(event) => update({ description: event.target.value })} className={inputClass} /></Field>
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <Button type="submit" disabled={action.isBusy}>{editing ? "Save service" : "Add service"}</Button>
            {editing && <Button variant="secondary" onClick={reset}>Cancel edit</Button>}
          </div>
        </form>
      </Panel>
      <Panel title="Your services">
        {!services ? !error && <LoadingState /> : services.length === 0 ? <EmptyState>No services yet. Add your first service above.</EmptyState> : (
          <ul className="grid gap-3 xl:grid-cols-2">
            {services.map((service) => (
              <li key={service.id} className="flex flex-col rounded-xl border border-line p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words font-bold text-brand">{service.name}</h3>
                  <Badge tone={service.available ? "good" : "neutral"}>{service.available ? "Available" : "Unavailable"}</Badge>
                </div>
                <p className="mt-1 text-xs text-gray-600">{service.category}</p>
                <p className="mt-2 text-sm">From <b>{formatMoney(service.startingPrice)}</b> {service.unit}</p>
                {service.description && <p className="mt-2 break-words text-sm text-gray-600">{service.description}</p>}
                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  <Button small variant="secondary" disabled={action.isBusy} aria-label={`Edit ${service.name}`} onClick={() => edit(service)}>Edit</Button>
                  <Button small variant="secondary" disabled={action.isBusy} aria-label={`Mark ${service.name} ${service.available ? "unavailable" : "available"}`}
                    onClick={() => void action.run(() => portal.services.toggleAvailability(service.id), "Availability updated.")}>
                    {service.available ? "Mark unavailable" : "Mark available"}
                  </Button>
                  <Button small variant="danger" disabled={action.isBusy} aria-label={`Delete ${service.name}`} onClick={() => void remove(service)}>Delete</Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

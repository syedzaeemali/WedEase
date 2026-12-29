"use client";

import { useState, type FormEvent } from "react";
import { Panel } from "@/components/ui/panel";
import { formatMoney } from "../../couple/model";
import { pricingUnits, type PricingUnit, type VendorService, type VendorServiceInput } from "../model";

type ServiceManagerProps = {
  services: VendorService[];
  isBusy: boolean;
  onSave: (input: VendorServiceInput, serviceId?: string) => Promise<boolean>;
  onToggle: (serviceId: string) => Promise<boolean>;
  onDelete: (serviceId: string) => Promise<boolean>;
};

// Price stays text while typing so the field can be empty instead of snapping to 0.
// Visibility is changed only by the list's Hide/Activate button, never by this form.
type ServiceDraft = Omit<VendorServiceInput, "price" | "isActive"> & { price: string };

const blankService: ServiceDraft = { name: "", description: "", price: "", unit: "per event" };
const fieldClass = "rounded-lg border bg-white p-2.5 font-normal";

export function ServiceManager({ services, isBusy, onSave, onToggle, onDelete }: ServiceManagerProps) {
  const [draft, setDraft] = useState(blankService);
  const [editingId, setEditingId] = useState<string | null>(null);

  function edit(service: VendorService) {
    setEditingId(service.id);
    setDraft({
      name: service.name, description: service.description,
      price: String(service.price), unit: service.unit,
    });
  }

  function reset() {
    setEditingId(null);
    setDraft(blankService);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const isActive = services.find((service) => service.id === editingId)?.isActive ?? true;
    if (await onSave({ ...draft, price: Number(draft.price), isActive }, editingId ?? undefined)) reset();
  }

  async function remove(service: VendorService) {
    if (!window.confirm(`Delete "${service.name}"? This cannot be undone.`)) return;
    if (await onDelete(service.id) && editingId === service.id) reset();
  }

  return (
    <Panel title="Services & pricing">
      <form onSubmit={(event) => void submit(event)} className="grid gap-4 rounded-xl bg-[#FAF7FC] p-4 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium sm:col-span-2">Service name
          <input required maxLength={120} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm font-medium">Price (Rs.)
          <input required type="number" min={1} step={1} value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm font-medium">Charged
          <select value={draft.unit} onChange={(event) => setDraft({ ...draft, unit: event.target.value as PricingUnit })} className={fieldClass}>
            {pricingUnits.map((unit) => <option key={unit}>{unit}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium sm:col-span-2">Description (optional)
          <textarea rows={2} maxLength={400} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} className={`${fieldClass} resize-y`} />
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button disabled={isBusy} className="rounded-xl bg-[#51265F] px-5 py-3 font-semibold text-white disabled:opacity-60">
            {isBusy ? "Saving…" : editingId ? "Save service" : "Add service"}
          </button>
          {editingId && <button type="button" onClick={reset} className="rounded-xl border px-5 py-3">Cancel edit</button>}
        </div>
      </form>

      <ul className="mt-5 grid gap-3 xl:grid-cols-2">
        {services.map((service) => (
          <li key={service.id} className="flex flex-col rounded-xl border border-[#EEE4F3] p-4">
            <div className="flex items-start justify-between gap-3">
              <h4 className="min-w-0 break-words font-bold text-[#51265F]">{service.name}</h4>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${service.isActive ? "bg-emerald-100 text-emerald-900" : "bg-gray-100 text-gray-700"}`}>
                {service.isActive ? "Active" : "Hidden"}
              </span>
            </div>
            <p className="mt-1 text-sm"><b>{formatMoney(service.price)}</b> {service.unit}</p>
            {service.description && <p className="mt-2 break-words text-sm text-gray-600">{service.description}</p>}
            <div className="mt-auto flex flex-wrap gap-2 pt-4">
              <button type="button" disabled={isBusy} aria-label={`Edit ${service.name}`} onClick={() => edit(service)} className="rounded-lg border px-3 py-2 text-sm">Edit</button>
              <button type="button" disabled={isBusy} aria-label={`${service.isActive ? "Hide" : "Activate"} ${service.name}`} onClick={() => void onToggle(service.id)} className="rounded-lg border px-3 py-2 text-sm">
                {service.isActive ? "Hide" : "Activate"}
              </button>
              <button type="button" disabled={isBusy} aria-label={`Delete ${service.name}`} onClick={() => void remove(service)} className="rounded-lg border border-rose-200 px-3 py-2 text-sm text-rose-700">Delete</button>
            </div>
          </li>
        ))}
      </ul>
      {services.length === 0 && <p className="mt-5 text-sm text-gray-500">No services yet. Add your first service above.</p>}
    </Panel>
  );
}

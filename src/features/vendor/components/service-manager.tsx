"use client";

import { useCallback, useState } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { Badge, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { SelectField, TextArea, TextField, useForm } from "@/components/ui/form";
import { ImageField, Picture } from "@/components/ui/image";
import { Panel } from "@/components/ui/panel";
import { pricingUnits, type PricingUnit, type VendorService } from "@/domain/vendor";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { formatMoney } from "@/lib/money";
import { useVendor } from "../vendor-context";

const blank = { name: "", category: "", description: "", price: "", unit: "per event" as PricingUnit, maxGuests: "", image: null as string | null };

export function ServiceManager() {
  const { catalog, profile } = useVendor();
  const load = useCallback(async () => {
    const [services, categories, vendor] = await Promise.all([catalog.listServices(), profile.listCategories(), profile.getProfile()]);
    return { services, categories, ownCategory: vendor.category };
  }, [catalog, profile]);
  const state = useLiveData(load);
  const action = useAction();
  const { values, set, setValues, onSubmit } = useForm(blank);
  const [editing, setEditing] = useState<VendorService | null>(null);
  const reset = () => { setEditing(null); setValues(blank); };

  function edit(service: VendorService) {
    setEditing(service);
    setValues({ name: service.name, category: service.category, description: service.description, price: String(service.startingPrice), unit: service.unit, maxGuests: service.maxGuests === null ? "" : String(service.maxGuests), image: service.image });
  }

  return (
    <Loaded state={state}>{({ services, categories, ownCategory }) => {
      const submit = onSubmit(async () => {
        const { price, maxGuests, ...rest } = values;
        const available = services.find((service) => service.id === editing?.id)?.available ?? true;
        const input = { ...rest, category: rest.category || ownCategory, startingPrice: Number(price), maxGuests: maxGuests ? Number(maxGuests) : null, available };
        if (await action.run(() => catalog.saveService(input, editing?.id), editing ? "Service updated." : "Service added.")) reset();
      });
      return (
        <>
          <Messages error={action.error} notice={action.notice} />
          <Panel title={editing ? `Edit ${editing.name}` : "Add a service"}>
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <TextField label="Service name" required maxLength={120} value={values.name} onChange={set("name")} />
              <SelectField label="Category" value={values.category || ownCategory} onChange={set("category")} options={categories} />
              <TextField label="Price (Rs.)" type="number" min={1} required value={values.price} onChange={set("price")} />
              <SelectField label="Charged" value={values.unit} onChange={(unit) => set("unit")(unit as PricingUnit)} options={pricingUnits} />
              <TextField label="Most guests you can serve (optional)" type="number" min={1} value={values.maxGuests} onChange={set("maxGuests")} />
              <ImageField label="Service image (optional)" value={values.image} onChange={set("image")} />
              <TextArea label="Description (optional)" className="sm:col-span-2" maxLength={400} value={values.description} onChange={set("description")} />
              <div className="flex gap-3"><Button type="submit" disabled={action.isBusy}>{editing ? "Save service" : "Add service"}</Button>{editing && <Button variant="secondary" onClick={reset}>Cancel edit</Button>}</div>
            </form>
          </Panel>
          <Panel title="Your services">
            {services.length === 0 ? <EmptyState>No services yet.</EmptyState> : <ul className="grid gap-4 xl:grid-cols-2">{services.map((service) => (
              <li key={service.id} className="flex flex-col rounded-xl border border-line p-4 text-sm">
                <div className="flex gap-4">{service.image && <Picture src={service.image} name={service.name} className="h-20 w-28 shrink-0" />}
                  <div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-3"><h3 className="break-words font-bold text-brand">{service.name}</h3><Badge tone={service.available ? "good" : "neutral"}>{service.available ? "Available" : "Unavailable"}</Badge>{service.hiddenByAdmin && <Badge tone="bad">Hidden by admin</Badge>}</div>
                    <p className="text-xs text-gray-600">{service.category}{service.maxGuests && ` · up to ${service.maxGuests} guests`}</p><p className="mt-2"><b>{formatMoney(service.startingPrice)}</b> {service.unit}</p><p className="text-gray-600">{service.description}</p></div></div>
                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  <Button small variant="secondary" aria-label={`Edit ${service.name}`} onClick={() => edit(service)}>Edit</Button>
                  <Button small variant="secondary" disabled={action.isBusy} onClick={() => void action.run(() => catalog.toggleAvailability(service.id), "Availability updated.")}>{service.available ? "Mark unavailable" : "Mark available"}</Button>
                  <ConfirmButton small disabled={action.isBusy} aria-label={`Delete ${service.name}`} question={`Delete "${service.name}"?`} onConfirm={() => void action.run(() => catalog.deleteService(service.id), "Service deleted.").then((done) => { if (done && editing?.id === service.id) reset(); })}>Delete</ConfirmButton>
                </div>
              </li>
            ))}</ul>}
          </Panel>
        </>
      );
    }}</Loaded>
  );
}

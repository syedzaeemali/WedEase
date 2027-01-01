"use client";

import { useCallback, useState } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { Badge, Loaded, Messages } from "@/components/ui/feedback";
import { TextField } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useAdmin } from "../admin-context";

export function CategoryManager() {
  const { categories: service } = useAdmin();
  const load = useCallback(() => service.list(), [service]);
  const state = useLiveData(load);
  const action = useAction();
  const [name, setName] = useState("");
  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title="Add a category">
        <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void action.run(() => service.add(name), "Category added.").then((done) => { if (done) setName(""); }); }}>
          <TextField label="Name" required maxLength={60} value={name} onChange={setName} /><Button type="submit" disabled={action.isBusy}>Add category</Button>
        </form>
      </Panel>
      <Panel title="Categories and listings">
        <Loaded state={state}>{(categories) => <ul className="divide-y divide-line">{categories.map((category) => (
          <li key={category.id} className="flex flex-wrap items-start justify-between gap-3 py-4 text-sm">
            <div className="min-w-0 flex-1"><b>{category.name}</b> {!category.active && <Badge>Hidden</Badge>}{category.listings.length === 0 && <p className="text-xs text-gray-600">No listings</p>}
              <ul className="mt-2 space-y-2">{category.listings.map((listing) => (
                <li key={listing.serviceId} className="flex flex-wrap items-center gap-3 text-xs"><span>{listing.serviceName} ({listing.vendorName})</span>{listing.hidden && <Badge tone="bad">Hidden</Badge>}
                  <Button small variant="secondary" disabled={action.isBusy} aria-label={`${listing.hidden ? "Show" : "Hide"} listing ${listing.serviceName}`} onClick={() => void action.run(() => service.setListingHidden(listing.serviceId, !listing.hidden), "Listing updated.")}>{listing.hidden ? "Show listing" : "Hide listing"}</Button></li>
              ))}</ul></div>
            <div className="flex gap-2">
              <Button small variant="secondary" disabled={action.isBusy} aria-label={`${category.active ? "Hide" : "Show"} ${category.name}`} onClick={() => void action.run(() => service.setActive(category.id, !category.active), "Category updated.")}>{category.active ? "Hide" : "Show"}</Button>
              {category.listings.length === 0 && <ConfirmButton small disabled={action.isBusy} aria-label={`Delete ${category.name}`} question={`Delete ${category.name}?`} onConfirm={() => void action.run(() => service.delete(category.id), "Category deleted.")}>Delete</ConfirmButton>}
            </div>
          </li>
        ))}</ul>}</Loaded>
      </Panel>
    </>
  );
}

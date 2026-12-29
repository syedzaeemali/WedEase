"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { usePlannerPortal } from "../use-planner-portal";

const sources = [repositories.clients, repositories.users];
const blankClient = { coupleId: "", phone: "", notes: "" };

export function ClientList() {
  const portal = usePlannerPortal();
  const load = useCallback(async () => {
    const [clients, couples] = await Promise.all([portal.clients.list(), portal.clients.listUnassignedCouples()]);
    return { clients, couples };
  }, [portal]);
  const { data, error } = useLiveData(load, sources);
  const action = useAction();
  const [draft, setDraft] = useState(blankClient);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await action.run(() => portal.clients.create(draft), "Client added.")) setDraft(blankClient);
  }

  if (error) return <Messages error={error} />;
  if (!data) return <LoadingState />;
  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title="Your clients">
        {data.clients.length === 0 ? <EmptyState>No clients assigned to you yet.</EmptyState> : (
          <ul className="grid gap-3 md:grid-cols-2">
            {data.clients.map((client) => (
              <li key={client.id} className="flex items-start justify-between gap-3 rounded-xl border border-line p-4">
                <div className="min-w-0 break-words text-sm"><h3 className="font-bold text-brand">{client.name}</h3><p>{client.email}</p><p>{client.phone}</p></div>
                <Link href={`/planner/clients/${encodeURIComponent(client.id)}`} aria-label={`Open ${client.name}`} className={buttonClass("secondary", true)}>Open</Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Add a client">
        {data.couples.length === 0 ? <EmptyState>Every active couple already has a planner.</EmptyState> : (
          <form onSubmit={(event) => void submit(event)} className="grid gap-4 sm:grid-cols-2">
            <Field label="Couple" hint="Only couples without a planner are listed.">
              <select required value={draft.coupleId} onChange={(event) => setDraft({ ...draft, coupleId: event.target.value })} className={inputClass}>
                <option value="">Choose a couple</option>
                {data.couples.map((couple) => <option key={couple.id} value={couple.id}>{couple.name}</option>)}
              </select>
            </Field>
            <Field label="Phone"><input required type="tel" maxLength={20} value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} className={inputClass} /></Field>
            <Field label="Notes (optional)" className="sm:col-span-2"><textarea rows={3} maxLength={600} value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} className={inputClass} /></Field>
            <div><Button type="submit" disabled={action.isBusy}>Add client</Button></div>
          </form>
        )}
      </Panel>
    </>
  );
}

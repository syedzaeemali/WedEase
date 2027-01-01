"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { Badge, EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { SelectField, TextField, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { roleLabel, userRoles } from "@/domain/auth";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import type { Account } from "@/services/admin/account-admin-service";
import { useIdentity } from "../../auth/auth-context";
import { useAdmin } from "../admin-context";

export function AccountManager() {
  const { accounts: service } = useAdmin();
  const me = useIdentity();
  const load = useCallback(() => service.listAccounts(), [service]);
  const state = useLiveData(load);
  const action = useAction();
  const filters = useForm({ query: "", role: "All" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const query = filters.values.query.trim().toLowerCase();
  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title="Accounts">
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <TextField label="Search" type="search" value={filters.values.query} onChange={filters.set("query")} />
          <SelectField label="Role" value={filters.values.role} onChange={filters.set("role")} options={["All", ...userRoles.map((role) => ({ value: role, label: roleLabel[role] }))]} />
        </div>
        <Loaded state={state}>{(accounts) => {
          const shown = accounts.filter((account) => (filters.values.role === "All" || account.role === filters.values.role) && `${account.name} ${account.email}`.toLowerCase().includes(query));
          return shown.length === 0 ? <EmptyState>No account matches.</EmptyState> : <ul className="divide-y divide-line">{shown.map((account) => (
            <li key={account.id} className="py-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="min-w-0"><b>{account.name}</b><span className="block break-words text-xs text-gray-600">{account.email} · {roleLabel[account.role]}</span></span>
                <span className="flex flex-wrap items-center gap-2"><Badge tone={account.canSignIn ? "good" : "bad"}>{account.status}</Badge>
                  <Button small variant="secondary" aria-label={`Edit ${account.name}`} onClick={() => setEditingId(editingId === account.id ? null : account.id)}>{editingId === account.id ? "Close" : "Edit"}</Button>
                  {account.id !== me.id && <>
                    {account.role === "vendor" ? <Link href="/admin/vendors" className="text-xs font-bold text-brand-accent">Change status</Link>
                      : account.active ? <ConfirmButton small disabled={action.isBusy} aria-label={`Suspend ${account.name}`} question={`Suspend ${account.name}? They will be signed out.`} onConfirm={() => void action.run(() => service.setActive(account.id, false), "Account suspended.")}>Suspend</ConfirmButton>
                        : <Button small disabled={action.isBusy} aria-label={`Restore ${account.name}`} onClick={() => void action.run(() => service.setActive(account.id, true), "Account restored.")}>Restore</Button>}
                    <ConfirmButton small disabled={action.isBusy} aria-label={`Remove ${account.name}`} question={`Remove ${account.name} and their own records? This cannot be undone.`} onConfirm={() => void action.run(() => service.remove(account.id), "Account removed.")}>Remove</ConfirmButton>
                  </>}
                </span>
              </div>
              {editingId === account.id && <EditForm account={account} isBusy={action.isBusy} onSave={(input) => void action.run(() => service.update(account.id, input), "Account updated.").then((done) => { if (done) setEditingId(null); })} />}
            </li>
          ))}</ul>;
        }}</Loaded>
      </Panel>
    </>
  );
}

function EditForm({ account, isBusy, onSave }: { account: Account; isBusy: boolean; onSave: (input: { name: string; email: string }) => void }) {
  const { values, set, onSubmit } = useForm({ name: account.name, email: account.email });
  return (
    <form onSubmit={onSubmit(() => onSave(values))} className="mt-4 grid items-end gap-4 rounded-xl bg-surface p-4 sm:grid-cols-3">
      <TextField label="Name" required value={values.name} onChange={set("name")} /><TextField label="Email" type="email" required value={values.email} onChange={set("email")} /><div><Button type="submit" disabled={isBusy}>Save</Button></div>
    </form>
  );
}

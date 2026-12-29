"use client";

import { useCallback, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Field, inputClass } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useIdentity } from "../../auth/auth-context";
import { roleLabel, userRoles, type User, type UserRole } from "../../auth/model";
import { useAdminPortal } from "../use-admin-portal";

const sources = [repositories.users];

export function UserManagement() {
  const identity = useIdentity();
  const portal = useAdminPortal();
  const load = useCallback(() => portal.users.list(), [portal]);
  const { data: users, error } = useLiveData(load, sources);
  const action = useAction();
  const [query, setQuery] = useState("");
  const [role, setRole] = useState<UserRole | "all">("all");

  function toggle(user: User) {
    if (user.active && !window.confirm(`Deactivate ${user.name}? They will be signed out and cannot sign in until reactivated.`)) return;
    void action.run(() => portal.users.setActive(user.id, !user.active), user.active ? "User deactivated." : "User activated.");
  }

  if (error) return <Messages error={error} />;
  if (!users) return <LoadingState />;
  const visible = users.filter((user) => (role === "all" || user.role === role) &&
    `${user.name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <Messages error={action.error} notice={action.notice} />
      <Panel title="Users">
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <Field label="Search"><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or email" className={inputClass} /></Field>
          <Field label="Role">
            <select value={role} onChange={(event) => setRole(event.target.value as UserRole | "all")} className={inputClass}>
              <option value="all">All roles</option>
              {userRoles.map((item) => <option key={item} value={item}>{roleLabel[item]}</option>)}
            </select>
          </Field>
        </div>
        {visible.length === 0 ? <EmptyState>No users match these filters.</EmptyState> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_th]:px-3 [&_th]:py-3">
              <thead className="bg-surface text-xs text-gray-600"><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {visible.map((user) => (
                  <tr key={user.id} className="border-t border-line">
                    <td className="font-semibold">{user.name}</td><td>{user.email}</td><td>{roleLabel[user.role]}</td>
                    <td><Badge tone={user.active ? "good" : "bad"}>{user.active ? "Active" : "Inactive"}</Badge></td>
                    <td>{user.id === identity.id ? <span className="text-xs text-gray-600">Your account</span> : (
                      <Button small variant={user.active ? "danger" : "secondary"} disabled={action.isBusy} aria-label={`${user.active ? "Deactivate" : "Activate"} ${user.name}`} onClick={() => toggle(user)}>{user.active ? "Deactivate" : "Activate"}</Button>
                    )}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-xs text-gray-600">Roles are shown for review only. Each account owns records for its role, so changing a role would leave those records without an owner.</p>
      </Panel>
    </>
  );
}

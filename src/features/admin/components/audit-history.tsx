"use client";

import { useCallback } from "react";
import { EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useLiveData } from "@/hooks/use-live-data";
import type { AuditEntry } from "../model";
import { useAdminPortal } from "../use-admin-portal";

const sources = [repositories.audit];

export function AuditHistory() {
  const portal = useAdminPortal();
  const load = useCallback(() => portal.audit.list(), [portal]);
  const { data: entries, error } = useLiveData(load, sources);
  return (
    <Panel title="Admin changes">
      <Messages error={error} />
      {!entries ? !error && <LoadingState /> : entries.length === 0 ? <EmptyState>No admin changes yet.</EmptyState> : <AuditList entries={entries} />}
    </Panel>
  );
}

export function AuditList({ entries }: { entries: AuditEntry[] }) {
  return (
    <ul className="space-y-3">
      {entries.map((entry) => (
        <li key={entry.id} className="flex flex-wrap justify-between gap-2 border-b border-gray-100 pb-3 text-sm">
          <span><b>{entry.action}</b>: {entry.targetName}<span className="block text-xs text-gray-600">by {entry.actorName}</span></span>
          <time dateTime={entry.at} className="text-xs text-gray-600">{new Date(entry.at).toLocaleString("en-PK")}</time>
        </li>
      ))}
    </ul>
  );
}

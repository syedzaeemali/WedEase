"use client";

import Link from "next/link";
import { useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, Loaded } from "@/components/ui/feedback";
import { Panel } from "@/components/ui/panel";
import { createNotificationService } from "@/composition/services";
import { useLiveData } from "@/hooks/use-live-data";
import { formatTime } from "@/lib/dates";
import { useIdentity } from "../auth/auth-context";

/** Notices for any role. Couples and vendors also read their planner's notes here. */
export function Notices() {
  const identity = useIdentity();
  const service = useMemo(() => createNotificationService(identity), [identity]);
  const loadNotices = useCallback(() => service.list(), [service]);
  const loadNotes = useCallback(() => service.listNotes(), [service]);
  const notices = useLiveData(loadNotices);
  const notes = useLiveData(loadNotes);
  const showNotes = identity.role === "couple" || identity.role === "vendor";

  return (
    <>
      {showNotes && (
        <Panel title="Notes from the planner">
          <Loaded state={notes}>{(list) => list.length === 0 ? <EmptyState>No notes yet.</EmptyState> : (
            <ul className="space-y-3">{list.map((note) => (
              <li key={note.id} className="rounded-xl bg-surface p-4 text-sm"><p>{note.text}</p><p className="mt-2 text-xs text-gray-600">{note.authorName} · {formatTime(note.createdAt)}</p></li>
            ))}</ul>
          )}</Loaded>
        </Panel>
      )}
      <Panel title="Notices">
        <Loaded state={notices}>{(list) => list.length === 0 ? <EmptyState>Nothing new.</EmptyState> : (
          <>
            {list.some((notice) => !notice.read) && <Button small variant="secondary" className="mb-4" onClick={() => void service.markAllRead()}>Mark all as read</Button>}
            <ul className="divide-y divide-line">{list.map((notice) => (
              <li key={notice.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0"><p className={notice.read ? "text-gray-600" : "font-semibold"}>{notice.text}</p><p className="text-xs text-gray-600">{formatTime(notice.createdAt)}</p></div>
                <div className="flex items-center gap-3">{!notice.read && <Badge tone="info">New</Badge>}<Link href={notice.href} className="text-sm font-bold text-brand-accent">Open</Link></div>
              </li>
            ))}</ul>
          </>
        )}</Loaded>
      </Panel>
    </>
  );
}

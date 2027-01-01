"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PortalShell, type PortalNavItem } from "@/components/ui/portal-shell";
import { clock, createNotificationService, dailyRules } from "@/composition/services";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { useAuth, useIdentity } from "../auth/auth-context";

/** The same frame for all four portals. Each portal only supplies its name and navigation. */
export function PortalFrame({ portalName, navigation, children }: { portalName: string; navigation: readonly PortalNavItem[]; children: ReactNode }) {
  const { signOut } = useAuth();
  const identity = useIdentity();
  useEffect(() => { void dailyRules.run(); }, []);
  return (
    <PortalShell portalName={portalName} navigation={navigation} userName={identity.name} onSignOut={signOut}
      tools={<><ClockControl /><NoticeLink href={`/${identity.role}/notices`} /></>}>
      {children}
    </PortalShell>
  );
}

/** Moves the whole app to a later day, so deadlines can be shown without waiting for them. */
function ClockControl() {
  const today = useToday();
  const move = (days: number) => { clock.advance(days); void dailyRules.run(); };
  return (
    <div role="group" aria-label="Demo clock" className="flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-xs">
      <span>Today: <b>{today}</b></span>
      <Button small variant="secondary" onClick={() => move(1)}>+1 day</Button>
      <Button small variant="secondary" onClick={() => move(7)}>+7 days</Button>
      {clock.offsetDays > 0 && <Button small variant="secondary" onClick={() => clock.reset()}>Real date</Button>}
    </div>
  );
}

function NoticeLink({ href }: { href: string }) {
  const identity = useIdentity();
  const service = useMemo(() => createNotificationService(identity), [identity]);
  const load = useCallback(() => service.list(), [service]);
  const { data } = useLiveData(load);
  const unread = data?.filter((notice) => !notice.read).length ?? 0;
  return <Link href={href} aria-label={`Notices, ${unread} unread`} className="rounded-xl border border-line bg-white px-3 py-3 text-xs font-semibold text-brand">Notices{unread > 0 && <span className="ml-2 rounded-full bg-brand px-2 py-1 text-white">{unread}</span>}</Link>;
}

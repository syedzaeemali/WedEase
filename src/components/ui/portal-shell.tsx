"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

export type PortalNavItem = { href: string; label: string; icon: string };

type PortalShellProps = {
  portalName: string;
  navigation: readonly PortalNavItem[];
  userName: string;
  onSignOut: () => void;
  /** Extra controls for the header. */
  tools?: ReactNode;
  children: ReactNode;
};

/** Shared frame for every portal. The first navigation item is the portal's home page. */
export function PortalShell({ portalName, navigation, userName, onSignOut, tools, children }: PortalShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const home = navigation[0];
  const active = navigation.slice(1).find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)) ?? home;

  return (
    <div className="min-h-screen bg-surface text-ink md:flex">
      <aside className={`${mobileOpen ? "block" : "hidden"} fixed inset-y-0 left-0 z-30 w-64 overflow-y-auto bg-gradient-to-b from-brand to-[#351743] p-5 text-white md:sticky md:top-0 md:block md:h-screen md:w-[245px] md:shrink-0`}>
        <div className="border-b border-white/20 py-5 text-center">
          <div aria-hidden="true" className="text-3xl text-[#E8C77C]">✧ ♡ ✧</div>
          <p className="font-serif text-3xl font-bold">WedEase</p>
          <p className="mt-2 text-xs uppercase tracking-wider text-purple-200">{portalName}</p>
        </div>
        <nav aria-label={portalName} className="mt-7 space-y-2">
          {navigation.map((item) => (
            <Link key={item.href} href={item.href} aria-current={active.href === item.href ? "page" : undefined}
              onClick={() => setMobileOpen(false)}
              className={`flex w-full items-center gap-4 rounded-xl px-4 py-3 text-left text-sm transition ${active.href === item.href ? "bg-[#E7C8F3] font-bold text-brand shadow" : "text-purple-100 hover:bg-white/10"}`}>
              <span aria-hidden="true" className="text-xl">{item.icon}</span>{item.label}
            </Link>
          ))}
        </nav>
        <p className="mt-8 border-t border-white/20 pt-5 text-center text-xs text-purple-200">Prototype · data stays in this browser</p>
      </aside>
      {mobileOpen && <button aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-20 bg-black/40 md:hidden" />}

      <div className="min-w-0 flex-1 p-5 md:p-8">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button aria-label="Toggle navigation menu" aria-expanded={mobileOpen} onClick={() => setMobileOpen((open) => !open)} className="rounded-lg bg-brand px-3 py-2 text-white md:hidden">☰</button>
            <h1 className="text-2xl font-bold text-brand">{active.label}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {tools}
            <span className="text-gray-600">{userName}</span>
            <button onClick={onSignOut} className="rounded-lg border border-[#B68AD0] bg-white px-3 py-2 text-xs font-semibold text-brand">Sign out</button>
          </div>
        </header>
        <main className="space-y-6">{children}</main>
      </div>
    </div>
  );
}

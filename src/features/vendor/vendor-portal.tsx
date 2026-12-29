"use client";

import { useState } from "react";
import { MetricCard, Panel } from "@/components/ui/panel";
import { formatMoney } from "../couple/model";
import { BusinessProfileForm } from "./components/business-profile-form";
import { ServiceManager } from "./components/service-manager";
import {
  getProfileCompletion,
  getServiceCounts,
  vendorNavigation,
  type VendorSection,
  type VendorWorkspaceState,
} from "./model";
import { useVendorWorkspace } from "./use-vendor-workspace";

type VendorDashboardProps = { workspace: VendorWorkspaceState; onNavigate: (section: VendorSection) => void };

function VendorDashboard({ workspace, onNavigate }: VendorDashboardProps) {
  const { profile, services } = workspace;
  const counts = getServiceCounts(services);
  const completion = getProfileCompletion(profile);

  return (
    <>
      <section className="rounded-3xl border border-[#E5D4EE] bg-gradient-to-r from-[#EAD8F5] via-[#F4E8FA] to-[#FCEEF5] p-7 md:p-9">
        <p className="text-sm font-bold tracking-widest text-[#8951A3]">VENDOR PORTAL</p>
        <h2 className="mt-3 break-words font-serif text-3xl font-bold text-[#51265F] md:text-4xl">{profile.businessName}</h2>
        <p className="mt-3 text-[#65566C]">{profile.category} · {profile.city}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button onClick={() => onNavigate("Services & Pricing")} className="rounded-xl bg-[#51265F] px-5 py-3 text-white">Manage Services</button>
          <button onClick={() => onNavigate("Business Profile")} className="rounded-xl border border-[#B68AD0] bg-white px-5 py-3 text-[#51265F]">Edit Business Profile</button>
        </div>
      </section>

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard label="Active Services" value={counts.active} icon="◉" tone="#E5F0E5" />
        <MetricCard label="Hidden Services" value={counts.hidden} icon="▱" tone="#F1E5F8" />
        <MetricCard label="Profile Complete" value={`${completion}%`} icon="♙" tone="#FFF0DF" />
      </section>

      <Panel title="Your active services" className="mt-6">
        <ul className="space-y-3">
          {services.filter((service) => service.isActive).map((service) => (
            <li key={service.id} className="flex justify-between gap-3 border-b border-gray-100 pb-3 text-sm">
              <b className="min-w-0 break-words">{service.name}</b>
              <span className="shrink-0 text-gray-600">{formatMoney(service.price)} {service.unit}</span>
            </li>
          ))}
        </ul>
        {counts.active === 0 && <p className="text-sm text-gray-500">You have no active services.</p>}
      </Panel>
    </>
  );
}

export default function VendorPortal() {
  const { workspace, isBusy, error, saveProfile, saveService, toggleService, deleteService } = useVendorWorkspace();
  const [active, setActive] = useState<VendorSection>("Dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);

  function activeView(loaded: VendorWorkspaceState) {
    switch (active) {
      case "Dashboard":
        return <VendorDashboard workspace={loaded} onNavigate={setActive} />;
      case "Business Profile":
        return <BusinessProfileForm profile={loaded.profile} isBusy={isBusy} onSave={saveProfile} />;
      case "Services & Pricing":
        return <ServiceManager services={loaded.services} isBusy={isBusy} onSave={saveService} onToggle={toggleService} onDelete={deleteService} />;
      case "Booking Requests":
        return (
          <Panel title="Booking requests">
            <p className="text-gray-600">Booking requests and quotations will connect to the shared booking workflow.</p>
          </Panel>
        );
    }
  }

  return (
    <main className="min-h-screen bg-[#FAF8FC] text-[#30243A] md:flex">
      <aside className={`${mobileOpen ? "block" : "hidden"} fixed inset-y-0 left-0 z-30 w-64 overflow-y-auto bg-gradient-to-b from-[#51265F] to-[#351743] p-5 text-white md:sticky md:top-0 md:block md:h-screen md:w-[245px] md:shrink-0`}>
        <div className="border-b border-white/20 py-5 text-center">
          <div aria-hidden="true" className="text-3xl text-[#E8C77C]">✧ ♡ ✧</div>
          <h1 className="font-serif text-3xl font-bold">WedEase</h1>
          <p className="mt-2 text-xs tracking-wider text-purple-200">VENDOR PORTAL</p>
        </div>
        <nav id="vendor-navigation" aria-label="Vendor portal" className="mt-7 space-y-2">
          {vendorNavigation.map((item) => (
            <button key={item.name} aria-current={active === item.name ? "page" : undefined}
              onClick={() => { setActive(item.name); setMobileOpen(false); }}
              className={`flex w-full items-center gap-4 rounded-xl px-4 py-3 text-left text-sm transition ${active === item.name ? "bg-[#E7C8F3] font-bold text-[#51265F] shadow" : "text-purple-100 hover:bg-white/10"}`}>
              <span aria-hidden="true" className="text-xl">{item.icon}</span>{item.name}
            </button>
          ))}
        </nav>
        <div className="mt-8 border-t border-white/20 pt-5 text-center text-xs text-purple-200">WedEase · Frontend demo</div>
      </aside>
      {mobileOpen && <button aria-label="Close navigation menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-20 bg-black/40 md:hidden" />}

      <section className="min-w-0 flex-1 p-5 md:p-8">
        <header className="mb-7 flex items-center gap-3">
          <button aria-label="Toggle navigation menu" aria-expanded={mobileOpen} aria-controls="vendor-navigation" onClick={() => setMobileOpen((open) => !open)} className="rounded-lg bg-[#51265F] px-3 py-2 text-white md:hidden">☰</button>
          <div>
            <p className="text-xs text-gray-500">WEDEASE VENDOR WORKSPACE</p>
            <h2 className="text-2xl font-bold text-[#51265F]">{active}</h2>
          </div>
        </header>

        {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
        {!workspace && !error && <p role="status" className="mb-5 text-sm text-gray-500">Loading your vendor workspace…</p>}
        {workspace && activeView(workspace)}
        <footer className="pb-4 pt-10 text-center text-xs text-gray-400">WedEase · Wedding Planning Management System</footer>
      </section>
    </main>
  );
}

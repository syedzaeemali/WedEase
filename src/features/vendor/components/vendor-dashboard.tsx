"use client";

import Link from "next/link";
import { useCallback } from "react";
import { buttonClass } from "@/components/ui/button";
import { Badge, EmptyState, LoadingState, Messages } from "@/components/ui/feedback";
import { MetricCard, Panel } from "@/components/ui/panel";
import { repositories } from "@/composition/repositories";
import { useLiveData } from "@/hooks/use-live-data";
import { BookingStatusBadge } from "../../booking/components/booking-explorer";
import { countByStatus } from "../../booking/model";
import { useVendorPortal } from "../use-vendor-portal";

const sources = [repositories.vendors, repositories.services, repositories.bookings];

export function VendorDashboard() {
  const portal = useVendorPortal();
  const load = useCallback(async () => {
    const [profile, services, bookings] = await Promise.all([portal.profile.getProfile(), portal.services.list(), portal.bookings.list()]);
    return { profile, services, bookings };
  }, [portal]);
  const { data, error } = useLiveData(load, sources);

  if (error) return <Messages error={error} />;
  if (!data) return <LoadingState />;
  const { profile, services, bookings } = data;
  const counts = countByStatus(bookings);

  return (
    <>
      <section className="rounded-3xl border border-[#E5D4EE] bg-gradient-to-r from-[#EAD8F5] via-[#F4E8FA] to-[#FCEEF5] p-7 md:p-9">
        <p className="text-sm font-bold tracking-widest text-[#74408c]">WELCOME BACK</p>
        <h2 className="mt-3 break-words font-serif text-3xl font-bold text-brand md:text-4xl">{profile.businessName}</h2>
        <p className="mt-3 text-[#65566C]">{profile.category} · {profile.city}</p>
        {profile.status === "inactive" && <p className="mt-3"><Badge tone="bad">Hidden from couples by an admin</Badge></p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/vendor/services" className={buttonClass()}>Add Service</Link>
          <Link href="/vendor/bookings" className={buttonClass("secondary")}>View Bookings</Link>
        </div>
      </section>
      <section aria-label="Key figures" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total Bookings" value={bookings.length} icon="▤" tone="#F1E5F8" />
        <MetricCard label="Pending Bookings" value={counts.pending} icon="◷" tone="#FFF0DF" />
        <MetricCard label="Confirmed Bookings" value={counts.confirmed} icon="☑" tone="#E5F0E5" />
        <MetricCard label="Total Services" value={services.length} icon="✦" tone="#FBE6ED" />
      </section>
      <Panel title="Recent bookings">
        {bookings.length === 0 ? <EmptyState>No bookings yet. Couples can request your available services from their portal.</EmptyState> : (
          <ul className="space-y-3">
            {bookings.slice(0, 5).map((booking) => (
              <li key={booking.id} className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3 text-sm">
                <span className="min-w-0"><b>{booking.coupleName}</b><span className="block text-xs text-gray-600">{booking.serviceName} · {booking.eventDate}</span></span>
                <BookingStatusBadge status={booking.status} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

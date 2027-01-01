"use client";

import { useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { SelectField, TextArea, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { complaintCategories, type ComplaintCategory } from "@/domain/platform";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { ComplaintList } from "../../portal/complaint-list";
import { useCouple } from "../couple-context";

export function CoupleComplaints() {
  const { services } = useCouple();
  const load = useCallback(async () => {
    const [complaints, files] = await Promise.all([services.complaints.list(), services.bookings.list()]);
    return { complaints, bookings: files.map((file) => file.booking) };
  }, [services]);
  const state = useLiveData(load);
  const action = useAction();
  const { values, set, onSubmit } = useForm({ bookingId: useSearchParams().get("booking") ?? "", category: complaintCategories[0] as string, details: "" });
  const submit = onSubmit(async () => {
    if (await action.run(() => services.complaints.file(values.bookingId, values.category as ComplaintCategory, values.details), "Complaint sent to the admin.")) set("details")("");
  });

  return (
    <Loaded state={state}>{({ complaints, bookings }) => (
      <>
        <Messages error={action.error} notice={action.notice} />
        <Panel title="Report a problem">
          {bookings.length === 0 ? <EmptyState>You can report a problem with a vendor you booked.</EmptyState> : (
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <SelectField label="Booking" required value={values.bookingId} onChange={set("bookingId")} options={[{ value: "", label: "Choose a booking" }, ...bookings.map((booking) => ({ value: booking.id, label: `${booking.vendorName}, ${booking.serviceName}, ${booking.eventDate}` }))]} />
              <SelectField label="About" value={values.category} onChange={set("category")} options={complaintCategories} />
              <TextArea label="What happened" className="sm:col-span-2" required minLength={20} maxLength={1200} value={values.details} onChange={set("details")} />
              <div><Button type="submit" disabled={action.isBusy}>Send complaint</Button></div>
            </form>
          )}
        </Panel>
        <ComplaintList complaints={complaints} empty="You have no complaints." />
      </>
    )}</Loaded>
  );
}

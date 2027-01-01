"use client";

import { useCallback } from "react";
import { Loaded } from "@/components/ui/feedback";
import { useLiveData } from "@/hooks/use-live-data";
import { EventManager } from "../../wedding/components/event-manager";
import { assigneeOptions, TaskManager } from "../../wedding/components/task-manager";
import { useCouple } from "../couple-context";

export function CoupleEvents() {
  const { services, wedding } = useCouple();
  const load = useCallback(() => services.events.list(wedding.id), [services, wedding.id]);
  const state = useLiveData(load);
  return <Loaded state={state}>{(events) => <EventManager weddingId={wedding.id} events={events} service={services.events} />}</Loaded>;
}

export function CoupleTasks() {
  const { services, wedding } = useCouple();
  const load = useCallback(async () => {
    const [events, files] = await Promise.all([services.events.list(wedding.id), services.bookings.list()]);
    return { events, bookings: files.map((file) => file.booking) };
  }, [services, wedding.id]);
  const state = useLiveData(load);
  return <Loaded state={state}>{({ events, bookings }) => <TaskManager weddingId={wedding.id} events={events} service={services.tasks} assignees={assigneeOptions(Boolean(wedding.plannerId), bookings)} />}</Loaded>;
}

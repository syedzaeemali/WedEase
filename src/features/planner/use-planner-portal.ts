"use client";

import { useCallback, useMemo } from "react";
import { repositories } from "../../composition/repositories";
import { useLiveData } from "../../hooks/use-live-data";
import { ClientService } from "../../services/planner/client-service";
import { UserCoupleDirectory } from "../../services/planner/couple-directory";
import { PlannerEventService } from "../../services/planner/planner-event-service";
import { PlannerTaskService } from "../../services/planner/planner-task-service";
import { useIdentity } from "../auth/auth-context";

/** Builds the planner use cases for the signed-in planner. */
export function usePlannerPortal() {
  const identity = useIdentity();
  return useMemo(() => {
    const { clients, plannerEvents: events, plannerTasks: tasks, bookings, users } = repositories;
    return {
      clients: new ClientService(identity, { clients, events, tasks, bookings, couples: new UserCoupleDirectory(users) }),
      events: new PlannerEventService(identity, { events, clients, tasks }),
      tasks: new PlannerTaskService(identity, { tasks, clients, events }),
    };
  }, [identity]);
}

const sources = [repositories.clients, repositories.plannerEvents, repositories.plannerTasks, repositories.users];

/** The planner's own clients, events and tasks. Most planner pages need all three. */
export function usePlannerData() {
  const portal = usePlannerPortal();
  const load = useCallback(async () => {
    const [clients, events, tasks] = await Promise.all([portal.clients.list(), portal.events.list(), portal.tasks.list()]);
    return { clients, events, tasks };
  }, [portal]);
  return { portal, ...useLiveData(load, sources) };
}

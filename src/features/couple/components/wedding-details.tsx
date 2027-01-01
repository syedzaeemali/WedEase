"use client";

import { useCallback } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { EmptyState, Loaded, Messages } from "@/components/ui/feedback";
import { TextArea, TextField, useForm } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { authService } from "@/composition/services";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useIdentity } from "../../auth/auth-context";
import { useCouple } from "../couple-context";

export function WeddingDetails() {
  return <><DetailsForm /><div className="grid items-start gap-6 lg:grid-cols-2"><PlannerChoice /><AccountForm /></div></>;
}

function DetailsForm() {
  const { services, wedding } = useCouple();
  const { weddingName, coupleNames, date, venue, city, requirements } = wedding;
  const { values, set, onSubmit } = useForm({ weddingName, coupleNames, date, venue, city, requirements });
  const action = useAction();
  return (
    <Panel title="Wedding details">
      <form onSubmit={onSubmit(() => action.run(() => services.wedding.updateDetails(values), "Wedding details saved."))} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Messages error={action.error} notice={action.notice} /></div>
        <TextField label="Wedding name" required value={values.weddingName} onChange={set("weddingName")} />
        <TextField label="Couple names" required value={values.coupleNames} onChange={set("coupleNames")} />
        <TextField label="Main date" type="date" required value={values.date} onChange={set("date")} />
        <TextField label="Main venue" required value={values.venue} onChange={set("venue")} />
        <TextField label="City" required value={values.city} onChange={set("city")} />
        <TextArea label="What you want (your planner reads this)" className="sm:col-span-2" maxLength={1000} value={values.requirements} onChange={set("requirements")} />
        <div><Button type="submit" disabled={action.isBusy}>Save details</Button></div>
      </form>
    </Panel>
  );
}

function PlannerChoice() {
  const { services } = useCouple();
  const load = useCallback(() => services.wedding.getPlanners(), [services]);
  const state = useLiveData(load);
  const action = useAction();
  return (
    <Panel title="Your planner">
      <Messages error={action.error} notice={action.notice} />
      <Loaded state={state}>{({ current, requested }) => (
        <div className="space-y-4 text-sm">
          {requested && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p><b>{requested}</b> asked to plan your wedding. They will see your events, tasks, budget and guest counts.</p>
              <div className="mt-3 flex gap-2">
                <Button small disabled={action.isBusy} onClick={() => void action.run(() => services.wedding.answerPlanner(true), "Planner accepted.")}>Accept</Button>
                <Button small variant="secondary" disabled={action.isBusy} onClick={() => void action.run(() => services.wedding.answerPlanner(false), "Request declined.")}>Decline</Button>
              </div>
            </div>
          )}
          {current ? (
            <div className="flex flex-wrap items-center justify-between gap-3"><b>{current}</b>
              <ConfirmButton small question={`Stop working with ${current}? They will no longer see your wedding.`} onConfirm={() => void action.run(() => services.wedding.removePlanner(), "Planner removed.")}>Remove planner</ConfirmButton>
            </div>
          ) : !requested && <EmptyState>No planner yet. Give a planner your account email and they can send you a request.</EmptyState>}
        </div>
      )}</Loaded>
    </Panel>
  );
}

function AccountForm() {
  const identity = useIdentity();
  const { values, set, onSubmit } = useForm({ name: identity.name, email: identity.email });
  const action = useAction();
  return (
    <Panel title="Your account">
      <form onSubmit={onSubmit(() => action.run(() => authService.updateAccount(identity, values), "Account saved."))} className="space-y-4">
        <Messages error={action.error} notice={action.notice} />
        <TextField label="Name" required value={values.name} onChange={set("name")} />
        <TextField label="Email" type="email" required value={values.email} onChange={set("email")} />
        <Button type="submit" disabled={action.isBusy}>Save account</Button>
      </form>
    </Panel>
  );
}

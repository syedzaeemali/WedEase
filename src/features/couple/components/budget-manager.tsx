"use client";

import { useCallback } from "react";
import { Button, ConfirmButton } from "@/components/ui/button";
import { Badge, EmptyState, Loaded, Messages, Progress } from "@/components/ui/feedback";
import { SelectField, TextField, useForm } from "@/components/ui/form";
import { MetricCard, Panel } from "@/components/ui/panel";
import { useAction } from "@/hooks/use-action";
import { useLiveData } from "@/hooks/use-live-data";
import { useToday } from "@/hooks/use-today";
import { formatMoney } from "@/lib/money";
import { useCouple } from "../couple-context";

export function BudgetManager() {
  const { services, wedding } = useCouple();
  const today = useToday();
  const load = useCallback(() => services.budget.get(wedding.id), [services, wedding.id]);
  const state = useLiveData(load);
  const action = useAction();
  const limit = useForm({ category: "", amount: "" });
  const expense = useForm({ category: "", title: "", amount: "", date: today });

  return (
    <Loaded state={state}>{({ summary, expenses, categories }) => {
      const options = [{ value: "", label: "Choose a category" }, ...categories];
      return (
        <>
          <Messages error={action.error} notice={action.notice} />
          <section className="grid gap-4 sm:grid-cols-3">
            <MetricCard label="Total budget" value={formatMoney(summary.total)} icon="◉" tone="#FFF0DF" />
            <MetricCard label="Spent or agreed" value={formatMoney(summary.spent)} icon="▤" tone="#F1E5F8" />
            <MetricCard label={summary.remaining < 0 ? "Over budget" : "Left"} value={formatMoney(Math.abs(summary.remaining))} icon="☑" tone={summary.remaining < 0 ? "#FBE6ED" : "#E5F0E5"} />
          </section>
          <Panel title="Budget by category">
            <ul className="space-y-4">{summary.lines.map((line) => (
              <li key={line.category} className="text-sm">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><b>{line.category}</b><span>{formatMoney(line.spent)} of {formatMoney(line.budget)} {line.remaining < 0 && <Badge tone="bad">{`Over by ${formatMoney(-line.remaining)}`}</Badge>}</span></div>
                <Progress label={`${line.category} used`} percent={line.budget ? (line.spent / line.budget) * 100 : line.spent ? 101 : 0} />
              </li>
            ))}</ul>
          </Panel>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Panel title="Set a category budget">
              <form className="space-y-4" onSubmit={limit.onSubmit(() => action.run(() => services.budget.setCategory(wedding.id, limit.values.category, Number(limit.values.amount)), "Budget saved."))}>
                <SelectField label="Category" required value={limit.values.category} onChange={(category) => limit.setValues({ category, amount: String(summary.lines.find((line) => line.category === category)?.budget ?? "") })} options={options} />
                <TextField label="Budget (Rs.)" type="number" min={0} required value={limit.values.amount} onChange={limit.set("amount")} />
                <Button type="submit" disabled={action.isBusy}>Save budget</Button>
              </form>
            </Panel>
            <Panel title="Add an expense">
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={expense.onSubmit(async () => {
                if (await action.run(() => services.budget.addExpense(wedding.id, { ...expense.values, amount: Number(expense.values.amount) }), "Expense added.")) expense.setValues({ category: "", title: "", amount: "", date: today });
              })}>
                <SelectField label="Category" required value={expense.values.category} onChange={expense.set("category")} options={options} />
                <TextField label="What for" required maxLength={120} value={expense.values.title} onChange={expense.set("title")} />
                <TextField label="Amount (Rs.)" type="number" min={1} required value={expense.values.amount} onChange={expense.set("amount")} />
                <TextField label="Date" type="date" required value={expense.values.date} onChange={expense.set("date")} />
                <div><Button type="submit" disabled={action.isBusy}>Add expense</Button></div>
              </form>
            </Panel>
          </div>
          <Panel title="Expenses">
            <p className="mb-3 text-sm text-gray-600">Agreed bookings are added here by themselves.</p>
            {expenses.length === 0 ? <EmptyState>No expenses yet.</EmptyState> : <ul className="divide-y divide-line">{expenses.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span><b>{item.title}</b><span className="block text-xs text-gray-600">{item.category} · {item.date}</span></span>
                <span className="flex items-center gap-3">{formatMoney(item.amount)}{item.bookingId ? <Badge tone="info">From booking</Badge>
                  : <ConfirmButton small aria-label={`Delete ${item.title}`} question={`Delete ${item.title}?`} onConfirm={() => void action.run(() => services.budget.deleteExpense(item.id), "Expense deleted.")}>Delete</ConfirmButton>}</span>
              </li>
            ))}</ul>}
          </Panel>
        </>
      );
    }}</Loaded>
  );
}

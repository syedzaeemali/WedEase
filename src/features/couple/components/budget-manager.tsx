"use client";

import { useState, type FormEvent } from "react";
import { Panel } from "@/components/ui/panel";
import { formatMoney, type Expense } from "../model";

type BudgetManagerProps = {
  budget: number;
  spent: number;
  expenses: Expense[];
  isBusy: boolean;
  onUpdateBudget: (amount: number) => Promise<boolean>;
  onUpdateExpense: (expenseId: string, amount: number) => Promise<boolean>;
  onUpdateExpenseBudget: (expenseId: string, amount: number) => Promise<boolean>;
};

function CategoryBudgetRow({
  expense,
  isBusy,
  onUpdateExpense,
  onUpdateExpenseBudget,
}: {
  expense: Expense;
  isBusy: boolean;
  onUpdateExpense: BudgetManagerProps["onUpdateExpense"];
  onUpdateExpenseBudget: BudgetManagerProps["onUpdateExpenseBudget"];
}) {
  const [spentDraft, setSpentDraft] = useState(String(expense.amount));
  const [budgetDraft, setBudgetDraft] = useState(String(expense.budget));
  const remaining = expense.budget - expense.amount;

  async function saveSpend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onUpdateExpense(expense.id, Number(spentDraft));
  }

  async function saveCategoryBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onUpdateExpenseBudget(expense.id, Number(budgetDraft));
  }

  return (
    <article className="rounded-xl border border-[#E9DDEF] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-bold text-[#51265F]">{expense.name}</h4>
        <p className={`text-sm font-semibold ${remaining < 0 ? "text-rose-700" : "text-emerald-700"}`}>
          {remaining < 0 ? `${formatMoney(Math.abs(remaining))} over category budget` : `${formatMoney(remaining)} remaining`}
        </p>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <form onSubmit={(event) => void saveCategoryBudget(event)} className="flex items-end gap-2">
          <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold text-gray-600">
            Category budget (Rs.)
            <input
              aria-label={`${expense.name} category budget in rupees`}
              type="number"
              min={0}
              step={1}
              required
              value={budgetDraft}
              onChange={(event) => setBudgetDraft(event.target.value)}
              className="rounded-lg border border-[#E5D8ED] p-2 text-sm text-[#30243A]"
            />
          </label>
          <button disabled={isBusy} className="rounded-lg border border-[#B68AD0] px-3 py-2 text-xs font-semibold text-[#51265F] disabled:opacity-50">Save</button>
        </form>
        <form onSubmit={(event) => void saveSpend(event)} className="flex items-end gap-2">
          <label className="grid min-w-0 flex-1 gap-1 text-xs font-semibold text-gray-600">
            Recorded spend (Rs.)
            <input
              aria-label={`${expense.name} expenses in rupees`}
              type="number"
              min={0}
              step={1}
              required
              value={spentDraft}
              onChange={(event) => setSpentDraft(event.target.value)}
              className="rounded-lg border border-[#E5D8ED] p-2 text-sm text-[#30243A]"
            />
          </label>
          <button disabled={isBusy} className="rounded-lg border border-[#B68AD0] px-3 py-2 text-xs font-semibold text-[#51265F] disabled:opacity-50">Save</button>
        </form>
      </div>
    </article>
  );
}

function TotalBudgetForm({ budget, isBusy, onUpdateBudget }: Pick<BudgetManagerProps, "budget" | "isBusy" | "onUpdateBudget">) {
  const [budgetDraft, setBudgetDraft] = useState(String(budget));

  async function saveTotalBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onUpdateBudget(Number(budgetDraft));
  }

  return (
    <form onSubmit={(event) => void saveTotalBudget(event)} className="mt-5 flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm font-semibold">
        Set total wedding budget (Rs.)
        <input type="number" min={0} step={1} required value={budgetDraft} onChange={(event) => setBudgetDraft(event.target.value)} className="w-60 rounded-xl border border-[#E5D8ED] p-3" />
      </label>
      <button disabled={isBusy} className="rounded-xl bg-[#51265F] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">Save total</button>
      <p className="basis-full text-xs text-gray-500">Saving a new total keeps category allocations in proportion.</p>
    </form>
  );
}

export function BudgetManager({
  budget,
  spent,
  expenses,
  isBusy,
  onUpdateBudget,
  onUpdateExpense,
  onUpdateExpenseBudget,
}: BudgetManagerProps) {
  const remaining = budget - spent;

  return (
    <div className="space-y-6">
      <Panel title="Budget summary">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-[#F4E8FA] p-4"><p className="text-xs text-gray-600">Total budget</p><p className="mt-1 text-lg font-bold text-[#51265F]">{formatMoney(budget)}</p></div>
          <div className="rounded-xl bg-[#F8F3E8] p-4"><p className="text-xs text-gray-600">Recorded spend</p><p className="mt-1 text-lg font-bold text-[#51265F]">{formatMoney(spent)}</p></div>
          <div className={`rounded-xl p-4 ${remaining < 0 ? "bg-rose-50" : "bg-emerald-50"}`}>
            <p className="text-xs text-gray-600">{remaining < 0 ? "Over budget" : "Remaining"}</p>
            <p className={`mt-1 text-lg font-bold ${remaining < 0 ? "text-rose-800" : "text-emerald-800"}`}>{formatMoney(Math.abs(remaining))}</p>
          </div>
        </div>
        {remaining < 0 && <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800">Recorded expenses exceed the wedding budget by {formatMoney(Math.abs(remaining))}.</p>}
        <TotalBudgetForm key={budget} budget={budget} isBusy={isBusy} onUpdateBudget={onUpdateBudget} />
      </Panel>

      <Panel title="Category allocations and expenses">
        <p className="mb-4 text-sm text-gray-600">Set a budget and track actual spend for each category. Category budgets add up to the total wedding budget.</p>
        <div className="space-y-3">
          {expenses.map((expense) => (
            <CategoryBudgetRow
              // Remounts the row when its saved values change, so the inputs never show old amounts.
              key={`${expense.id}-${expense.amount}-${expense.budget}`}
              expense={expense}
              isBusy={isBusy}
              onUpdateExpense={onUpdateExpense}
              onUpdateExpenseBudget={onUpdateExpenseBudget}
            />
          ))}
        </div>
      </Panel>
    </div>
  );
}

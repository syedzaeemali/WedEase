import type { Identity } from "../../domain/auth.ts";
import { summariseBudget, type BudgetSummary, type Expense } from "../../domain/wedding.ts";
import { ConflictError, NotFoundError } from "../../lib/errors.ts";
import { requiredText, validDate, ValidationError, wholeNumber } from "../../lib/validation.ts";
import { requireRole, requireWedding } from "../auth/access-policy.ts";
import type { Needs } from "../system/runtime.ts";

export type ExpenseInput = Pick<Expense, "category" | "title" | "amount" | "date">;

/** The couple's budget. Agreed bookings add their own expenses through the event bus. */
export class BudgetService {
  private readonly couple: Identity;
  private readonly deps: Needs<"weddings" | "budgets" | "expenses" | "categories">;

  constructor(couple: Identity, deps: Needs<"weddings" | "budgets" | "expenses" | "categories">) {
    requireRole(couple, "couple");
    this.couple = couple;
    this.deps = deps;
  }

  async get(weddingId: string): Promise<{ summary: BudgetSummary; expenses: Expense[]; categories: string[] }> {
    await requireWedding(this.deps.weddings, this.couple, weddingId);
    const [budgets, expenses, categories] = await Promise.all([this.deps.budgets.list(), this.deps.expenses.list(), this.deps.categories.list()]);
    const own = expenses.filter((item) => item.weddingId === weddingId);
    const summary = summariseBudget(budgets.filter((item) => item.weddingId === weddingId), own);
    const names = new Set([...summary.lines.map((line) => line.category), ...categories.filter((item) => item.active).map((item) => item.name)]);
    return { summary, expenses: own.sort((left, right) => right.date.localeCompare(left.date)), categories: [...names] };
  }

  async setCategory(weddingId: string, category: string, amount: number): Promise<void> {
    await requireWedding(this.deps.weddings, this.couple, weddingId);
    const name = requiredText(category, "Category", 60);
    const current = (await this.deps.budgets.list()).find((item) => item.weddingId === weddingId && item.name === name);
    await this.deps.budgets.save({ id: current?.id ?? `budget-${this.deps.createId()}`, weddingId, name, amount: wholeNumber(amount, "Budget", 0) });
  }

  async addExpense(weddingId: string, input: ExpenseInput): Promise<void> {
    const { categories } = await this.get(weddingId);
    if (!categories.includes(input.category)) throw new ValidationError("Choose a valid category.");
    await this.deps.expenses.save({
      id: `expense-${this.deps.createId()}`, weddingId, category: input.category, title: requiredText(input.title, "Expense", 120),
      amount: wholeNumber(input.amount, "Amount", 1), date: validDate(input.date, "Date"), bookingId: null,
    });
  }

  async deleteExpense(expenseId: string): Promise<void> {
    const expense = await this.deps.expenses.getById(expenseId);
    if (!expense) throw new NotFoundError("expense");
    await requireWedding(this.deps.weddings, this.couple, expense.weddingId);
    if (expense.bookingId) throw new ConflictError("This expense belongs to a booking. Cancel the booking to remove it.");
    await this.deps.expenses.delete(expenseId);
  }
}

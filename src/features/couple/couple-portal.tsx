"use client";

import { useState } from "react";
import { navigation, formatMoney } from "./model";
import type { WorkspaceSection } from "./model";
import { useCoupleWorkspace } from "./use-couple-workspace";
import { EventManager } from "./components/event-manager";
import { GuestManager } from "./components/guest-manager";
import { Panel, MetricCard } from "@/components/ui/panel";
import { WeddingProfileForm } from "./components/wedding-profile-form";
import { VendorServicesManager } from "./components/vendor-services-manager";

export default function CouplePortal() {
  const {
    workspace, engagement, bundles, isLoading, isBusy, error, search, setSearch, filteredTasks,
    completed, progress, spent, confirmed, pending, budgetUsage,
    saveProfile, saveEvent, deleteEvent, saveGuest, deleteGuest,
    addTask, toggleTask, deleteTask, updateBudget, updateExpense,
    selectBundle, fileComplaint,
  } = useCoupleWorkspace();
  const [active, setActive] = useState<WorkspaceSection>("Dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newTask, setNewTask] = useState("");

  async function submitTask() {
    const saved = await addTask(newTask);
    if (saved) setNewTask("");
  }

  function dashboard() {
    return (
      <>
        <section className="rounded-3xl border border-[#E5D4EE] bg-gradient-to-r from-[#EAD8F5] via-[#F4E8FA] to-[#FCEEF5] p-7 md:p-9">
          <p className="text-sm font-bold tracking-widest text-[#8951A3]">WELCOME TO WEDEASE</p>
          <h2 className="mt-3 font-serif text-3xl font-bold text-[#51265F] md:text-4xl">{workspace.profile.weddingName}</h2>
          <p className="mt-3 max-w-xl text-[#65566C]">
            {workspace.profile.coupleNames} · {workspace.profile.date} · {workspace.profile.venue}, {workspace.profile.city}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button onClick={() => setActive("Guests & RSVPs")} className="rounded-xl bg-[#51265F] px-5 py-3 text-white">Manage Guests</button>
            <button onClick={() => setActive("Wedding Details")} className="rounded-xl border border-[#B68AD0] bg-white px-5 py-3 text-[#51265F]">Edit Wedding Details</button>
          </div>
        </section>

        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard label="Total Guests" value={workspace.guests.length} icon="♧" tone="#E5F0E5" />
          <MetricCard label="Total Events" value={workspace.events.length} icon="▦" tone="#F1E5F8" />
          <MetricCard label="Total Budget" value={formatMoney(workspace.budget)} icon="◉" tone="#FFF0DF" />
          <MetricCard label="Tasks Completed" value={`${completed}/${workspace.tasks.length}`} icon="☑" tone="#FBE6ED" />
        </section>

        <section className="mt-6 grid gap-5 lg:grid-cols-3">
          <Panel title="Planning Progress">
            <div className="flex justify-between text-sm"><span>Completed tasks</span><b>{progress}%</b></div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#EEE4F3]">
              <div style={{ width: `${progress}%` }} className="h-full rounded-full bg-gradient-to-r from-[#8951A3] to-[#C18BDA]" />
            </div>
            <div className="mt-5 space-y-3">
              {workspace.tasks.slice(0, 5).map((task) => (
                <label key={task.id} className="flex items-center gap-3 text-sm">
                  <input type="checkbox" checked={task.done} onChange={() => void toggleTask(task.id)} className="h-4 w-4 accent-[#8951A3]" />
                  <span className={task.done ? "text-gray-400 line-through" : ""}>{task.title}</span>
                </label>
              ))}
            </div>
            <button onClick={() => setActive("Tasks & Checklist")} className="mt-5 text-sm font-bold text-[#8951A3]">View all tasks →</button>
          </Panel>
          <Panel title="Upcoming Events">
            <div className="space-y-4">
              {workspace.events.slice(0, 5).map((event) => (
                <div key={event.id} className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3 text-sm">
                  <span><span aria-hidden="true" style={{ color: event.color }}>● </span><b>{event.name}</b><span className="block text-xs text-gray-500">{event.venue}, {event.city}</span></span>
                  <span className="text-xs text-gray-500">{event.date}</span>
                </div>
              ))}
              {workspace.events.length === 0 && <p className="text-sm text-gray-500">Add an event to begin your timeline.</p>}
            </div>
            <button onClick={() => setActive("Events & Timeline")} className="mt-5 text-sm font-bold text-[#8951A3]">Manage events →</button>
          </Panel>
          <Panel title="Budget Overview">
            <p className="text-xl font-bold">{formatMoney(spent)}</p>
            <p className="mt-1 text-xs text-gray-500">Recorded expenses of {formatMoney(workspace.budget)}</p>
            <div className="mt-5 h-3 overflow-hidden rounded-full bg-[#EEE4F3]">
              <div style={{ width: `${Math.min(budgetUsage, 100)}%` }} className="h-full rounded-full bg-[#9856B8]" />
            </div>
            <p className="mt-2 text-right text-sm font-bold text-[#8951A3]">{budgetUsage}% used</p>
            <button onClick={() => setActive("Budget & Expenses")} className="mt-5 text-sm font-bold text-[#8951A3]">Manage budget →</button>
          </Panel>
        </section>
        <section className="mt-6 grid gap-5 lg:grid-cols-2">
          <Panel title="Guest RSVP Summary">
            <p className="text-sm">{confirmed} confirmed · {pending} pending · {workspace.guests.length} total</p>
            <button onClick={() => setActive("Guests & RSVPs")} className="mt-4 text-sm font-bold text-[#8951A3]">Manage guests →</button>
          </Panel>
          <Panel title="Wedding Details">
            <p className="text-sm">{workspace.profile.date} · {workspace.profile.venue}, {workspace.profile.city}</p>
            <button onClick={() => setActive("Wedding Details")} className="mt-4 text-sm font-bold text-[#8951A3]">Edit details →</button>
          </Panel>
        </section>
      </>
    );
  }

  function activeView() {
    if (active === "Wedding Details") return <WeddingProfileForm key={`${workspace.profile.weddingName}|${workspace.profile.coupleNames}|${workspace.profile.date}|${workspace.profile.venue}|${workspace.profile.city}`} profile={workspace.profile} onSave={saveProfile} />;
    if (active === "Events & Timeline") return <EventManager events={workspace.events} onSave={saveEvent} onDelete={deleteEvent} />;
    if (active === "Guests & RSVPs") return <GuestManager guests={workspace.guests} events={workspace.events} onSave={saveGuest} onDelete={deleteGuest} />;
    if (active === "Vendors & Services") return (
      <VendorServicesManager
        bundles={bundles}
        engagement={engagement}
        isBusy={isBusy}
        onSelectBundle={selectBundle}
        onFileComplaint={fileComplaint}
      />
    );
    if (active === "Tasks & Checklist") return (
      <Panel title="Wedding Checklist">
        <p className="text-sm text-gray-500">{completed} of {workspace.tasks.length} tasks completed</p>
        <form onSubmit={(event) => { event.preventDefault(); void submitTask(); }} className="my-5 flex gap-2">
          <input aria-label="Task name" value={newTask} onChange={(event) => setNewTask(event.target.value)} placeholder="Write a new task" className="min-w-0 flex-1 rounded-xl border p-3" />
          <button disabled={isBusy} className="rounded-xl bg-[#51265F] px-5 text-white disabled:opacity-60">Add</button>
        </form>
        {filteredTasks.map((task) => (
          <div key={task.id} className="flex items-center justify-between gap-3 border-b py-4">
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" checked={task.done} onChange={() => void toggleTask(task.id)} className="h-4 w-4 accent-[#8951A3]" />
              <span className={task.done ? "line-through text-gray-400" : ""}>{task.title}</span>
            </label>
            <button onClick={() => void deleteTask(task.id)} className="text-sm text-rose-500">Delete</button>
          </div>
        ))}
      </Panel>
    );
    if (active === "Budget & Expenses") return (
      <Panel title="Budget & Expenses">
        <label className="grid gap-1 text-sm font-medium">Total wedding budget (Rs.)
          <input type="number" min={0} value={workspace.budget} onChange={(event) => void updateBudget(Number(event.target.value))} className="mt-2 w-full rounded-xl border p-3" />
        </label>
        <h4 className="mt-6 text-2xl font-bold">{formatMoney(spent)}</h4>
        <p className="text-sm text-gray-500">Total recorded expenses</p>
        {workspace.expenses.map((expense) => (
          <label key={expense.id} className="mt-5 flex items-center justify-between gap-3 border-b pb-3 text-sm">
            <span>{expense.name}</span>
            <input aria-label={`${expense.name} expenses in rupees`} type="number" min={0} value={expense.amount} onChange={(event) => void updateExpense(expense.id, Number(event.target.value))} className="w-36 rounded-lg border p-2 text-right" />
          </label>
        ))}
      </Panel>
    );
    const descriptions: Partial<Record<WorkspaceSection, string>> = {
      "Vendors & Services": "Vendor discovery and comparison will connect to Aiman's module.",
      Bookings: "Booking requests and quotations will connect to the shared booking workflow.",
      Documents: "Wedding document management is not implemented yet.",
    };
    return <Panel title={active}><p className="text-gray-600">{descriptions[active] ?? "This area is planned for a later milestone."}</p></Panel>;
  }

  return (
    <main className="min-h-screen bg-[#FAF8FC] text-[#30243A] md:flex">
      <aside className={`${mobileOpen ? "block" : "hidden"} fixed inset-y-0 left-0 z-30 w-64 overflow-y-auto bg-gradient-to-b from-[#51265F] to-[#351743] p-5 text-white md:sticky md:top-0 md:block md:h-screen md:w-[245px] md:shrink-0`}>
        <div className="border-b border-white/20 py-5 text-center">
          <div aria-hidden="true" className="text-3xl text-[#E8C77C]">✧ ♡ ✧</div>
          <h1 className="font-serif text-3xl font-bold">WedEase</h1>
          <p className="mt-2 text-xs tracking-wider text-purple-200">WEDDING PLANNING<br />MANAGEMENT SYSTEM</p>
        </div>
        <nav id="couple-navigation" aria-label="Couple portal" className="mt-7 space-y-2">
          {navigation.map((item) => (
            <button key={item.name} aria-current={active === item.name ? "page" : undefined}
              onClick={() => { setActive(item.name); setMobileOpen(false); }}
              className={`flex w-full items-center gap-4 rounded-xl px-4 py-3 text-left text-sm transition ${active === item.name ? "bg-[#E7C8F3] font-bold text-[#51265F] shadow" : "text-purple-100 hover:bg-white/10"}`}>
              <span aria-hidden="true" className="text-xl">{item.icon}</span>{item.name}
            </button>
          ))}
        </nav>
        <div className="mt-8 border-t border-white/20 pt-5 text-center text-xs text-purple-200">WedEase · Frontend demo</div>
      </aside>

      <section className="min-w-0 flex-1 p-5 md:p-8">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button aria-label="Toggle navigation menu" aria-expanded={mobileOpen} aria-controls="couple-navigation" onClick={() => setMobileOpen((open) => !open)} className="rounded-lg bg-[#51265F] px-3 py-2 text-white md:hidden">☰</button>
            <div>
              <p className="text-xs text-gray-500">WEDEASE WORKSPACE</p>
              <h2 className="text-2xl font-bold text-[#51265F]">{active}</h2>
            </div>
          </div>
          <input value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search tasks" placeholder="Search tasks..." className="w-full rounded-xl border border-[#E5D8ED] bg-white px-4 py-3 text-sm focus:border-[#9856B8] sm:w-64" />
        </header>

        {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}</div>}
        {isLoading && <p role="status" className="mb-5 text-sm text-gray-500">Loading your saved wedding workspace…</p>}
        {active === "Dashboard" ? dashboard() : activeView()}
        <footer className="pb-4 pt-10 text-center text-xs text-gray-400">WedEase · Wedding Planning Management System</footer>
      </section>
    </main>
  );
}


"use client";

import { useState } from "react";

const navigation = [
  { icon: "⌂", name: "Dashboard" },
  { icon: "♡", name: "Wedding Details" },
  { icon: "♧", name: "Guests & RSVPs" },
  { icon: "▦", name: "Events & Timeline" },
  { icon: "◉", name: "Budget & Expenses" },
  { icon: "♙", name: "Vendors & Services" },
  { icon: "▤", name: "Bookings" },
  { icon: "☑", name: "Tasks & Checklist" },
  { icon: "▱", name: "Documents" },
];

const initialTasks = [
  "Finalize event list",
  "Book main venue",
  "Prepare guest list",
  "Confirm catering",
  "Book photographer",
  "Finalize decorations",
];

const initialEvents = [
  { name: "Engagement", date: "March 10, 2027", color: "#B68AD0" },
  { name: "Mehndi", date: "April 26, 2027", color: "#A5B98C" },
  { name: "Wedding", date: "April 27, 2027", color: "#E6A5B8" },
  { name: "Reception", date: "April 28, 2027", color: "#B68AD0" },
];

const initialExpenses = [
  { name: "Venue", amount: 600000, color: "#8951A3" },
  { name: "Catering", amount: 350000, color: "#D8AE6B" },
  { name: "Decoration", amount: 200000, color: "#C27CB7" },
  { name: "Photography", amount: 100000, color: "#8EAF88" },
  { name: "Others", amount: 100000, color: "#D6B9A2" },
];

const money = (n: number) => "Rs. " + n.toLocaleString("en-PK");

export default function CouplePortal() {
  const [active, setActive] = useState("Dashboard");
  const [tasks, setTasks] = useState(
    initialTasks.map((title, id) => ({ id, title, done: id < 2 }))
  );
  const [events, setEvents] = useState(initialEvents);
  const [expenses, setExpenses] = useState(initialExpenses);
  const [newTask, setNewTask] = useState("");
  const [newEvent, setNewEvent] = useState("");
  const [newGuest, setNewGuest] = useState("");
  const [guests, setGuests] = useState([
    { name: "Guest Example 1", status: "Confirmed" },
    { name: "Guest Example 2", status: "Pending" },
  ]);
  const [search, setSearch] = useState("");
  const [budget, setBudget] = useState(2000000);
  const [mobileOpen, setMobileOpen] = useState(false);

  const completed = tasks.filter(t => t.done).length;
  const progress = tasks.length
    ? Math.round(completed / tasks.length * 100)
    : 0;

  const spent = expenses.reduce((sum, e) => sum + e.amount, 0);
  const confirmed = guests.filter(g => g.status === "Confirmed").length;
  const pending = guests.filter(g => g.status === "Pending").length;

  function addTask() {
    if (!newTask.trim()) return;
    setTasks(old => [
      ...old,
      { id: Date.now(), title: newTask.trim(), done: false }
    ]);
    setNewTask("");
  }

  function addEvent() {
    if (!newEvent.trim()) return;
    setEvents(old => [
      ...old,
      { name: newEvent.trim(), date: "Date to be decided", color: "#B68AD0" }
    ]);
    setNewEvent("");
  }

  function addGuest() {
    if (!newGuest.trim()) return;
    setGuests(old => [...old, { name: newGuest.trim(), status: "Pending" }]);
    setNewGuest("");
  }

  const filteredTasks = tasks.filter(t =>
    t.title.toLowerCase().includes(search.toLowerCase())
  );

  function card(title: string, children: React.ReactNode) {
    return (
      <section className="rounded-2xl border border-[#E9DDEF] bg-white p-5 shadow-sm">
        <h3 className="mb-5 text-xl font-bold text-[#51265F]">{title}</h3>
        {children}
      </section>
    );
  }

  function dashboard() {
    return (
      <>
        <section className="rounded-3xl border border-[#E5D4EE] bg-gradient-to-r from-[#EAD8F5] via-[#F4E8FA] to-[#FCEEF5] p-7 md:p-9">
          <p className="text-sm font-bold tracking-widest text-[#8951A3]">
            WELCOME TO WEDEASE
          </p>
          <h2 className="mt-3 font-serif text-3xl font-bold text-[#51265F] md:text-4xl">
            Wedding Planning Dashboard
          </h2>
          <p className="mt-3 max-w-xl text-[#65566C]">
            Manage guests, budgets, vendors, bookings and wedding tasks
            from one convenient workspace.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button onClick={() => setActive("Guests & RSVPs")}
              className="rounded-xl bg-[#51265F] px-5 py-3 text-white">
              Manage Guests
            </button>
            <button onClick={() => setActive("Vendors & Services")}
              className="rounded-xl border border-[#B68AD0] bg-white px-5 py-3 text-[#51265F]">
              Explore Vendors
            </button>
          </div>
        </section>

        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Total Guests", guests.length, "♧", "#E5F0E5", "#52865B"],
            ["Total Events", events.length, "▦", "#F1E5F8", "#8951A3"],
            ["Total Budget", money(budget), "◉", "#FFF0DF", "#B9863E"],
            ["Tasks Completed", `${completed}/${tasks.length}`, "☑", "#FBE6ED", "#C05D85"],
          ].map(([name, value, icon, bg, color]) => (
            <div key={String(name)} style={{ background: String(bg) }}
              className="rounded-2xl border border-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">{name}</p>
                  <h3 style={{ color: String(color) }}
                    className="mt-2 text-xl font-bold">{value}</h3>
                </div>
                <span style={{ color: String(color) }}
                  className="text-3xl">{icon}</span>
              </div>
            </div>
          ))}
        </section>

        <section className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {card("Planning Progress", <>
            <div className="mb-2 flex justify-between text-sm">
              <span>Completed tasks</span><b>{progress}%</b>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-[#EEE4F3]">
              <div style={{ width: `${progress}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#8951A3] to-[#C18BDA]" />
            </div>
            <div className="mt-5 space-y-3">
              {tasks.slice(0, 5).map(task => (
                <label key={task.id} className="flex items-center gap-3 text-sm">
                  <input type="checkbox" checked={task.done}
                    onChange={() => setTasks(old => old.map(t =>
                      t.id === task.id ? { ...t, done: !t.done } : t
                    ))}
                    className="h-4 w-4 accent-[#8951A3]" />
                  <span className={task.done ? "text-gray-400 line-through" : ""}>
                    {task.title}
                  </span>
                </label>
              ))}
            </div>
            <button onClick={() => setActive("Tasks & Checklist")}
              className="mt-5 text-sm font-bold text-[#8951A3]">
              View all tasks →
            </button>
          </>)}

          {card("Upcoming Events", <>
            <div className="space-y-4">
              {events.slice(0, 5).map(event => (
                <div key={event.name}
                  className="flex items-center justify-between border-b border-gray-100 pb-3 text-sm">
                  <span><span style={{ color: event.color }}>● </span>
                    <b>{event.name}</b>
                  </span>
                  <span className="text-xs text-gray-500">{event.date}</span>
                </div>
              ))}
            </div>
            <button onClick={() => setActive("Events & Timeline")}
              className="mt-5 text-sm font-bold text-[#8951A3]">
              Manage events →
            </button>
          </>)}

          {card("Budget Overview", <>
            <p className="text-xl font-bold">{money(spent)}</p>
            <p className="mt-1 text-xs text-gray-500">Total recorded expenses</p>
            <div className="mt-5 h-3 overflow-hidden rounded-full bg-[#EEE4F3]">
              <div style={{ width: `${Math.min(spent / Math.max(budget, 1) * 100, 100)}%` }}
                className="h-full rounded-full bg-[#9856B8]" />
            </div>
            <p className="mt-2 text-right text-sm font-bold text-[#8951A3]">
              {Math.round(spent / Math.max(budget, 1) * 100)}% used
            </p>
            <div className="mt-5 space-y-3">
              {expenses.map(e => (
                <div key={e.name} className="flex justify-between text-sm">
                  <span><span style={{ color: e.color }}>● </span>{e.name}</span>
                  <b>{money(e.amount)}</b>
                </div>
              ))}
            </div>
            <button onClick={() => setActive("Budget & Expenses")}
              className="mt-5 text-sm font-bold text-[#8951A3]">
              Manage budget →
            </button>
          </>)}
        </section>

        <section className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
          {card("Vendors & Services", <>
            <p className="mb-4 text-sm text-gray-500">Explore vendor categories</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {["Venues", "Catering", "Decoration", "Photography"].map((v, i) => (
                <button key={v} onClick={() => setActive("Vendors & Services")}
                  className="rounded-xl bg-[#F1E5F8] p-4 text-center text-sm font-semibold text-[#713B83] hover:bg-[#E6D2F1]">
                  <span className="block text-2xl">{["⌂", "♨", "✿", "▣"][i]}</span>
                  {v}
                </button>
              ))}
            </div>
          </>)}

          {card("Booking Status", <>
            <div className="grid grid-cols-3 gap-3">
              {[
                ["✓", "Confirmed", confirmed, "#E5F0E5", "#52865B"],
                ["◷", "Pending", pending, "#F1E5F8", "#8951A3"],
                ["×", "Cancelled", 0, "#FBE6ED", "#C05D85"],
              ].map(([icon, label, count, bg, color]) => (
                <div key={String(label)} style={{ background: String(bg) }}
                  className="rounded-xl p-4 text-center">
                  <p style={{ color: String(color) }} className="text-2xl font-bold">
                    {icon} {count}
                  </p>
                  <p className="mt-2 text-xs">{label}</p>
                </div>
              ))}
            </div>
            <button onClick={() => setActive("Bookings")}
              className="mt-5 text-sm font-bold text-[#8951A3]">
              View bookings →
            </button>
          </>)}
        </section>
      </>
    );
  }

  function otherPage() {
    if (active === "Guests & RSVPs") return (
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h3 className="text-xl font-bold text-[#51265F]">Guest Management</h3>
        <p className="mt-2 text-sm text-gray-500">
          Add guests and track their RSVP status.
        </p>
        <div className="my-5 flex flex-wrap gap-2">
          <input value={newGuest} onChange={e => setNewGuest(e.target.value)}
            placeholder="Enter guest name" className="min-w-0 flex-1 rounded-xl border p-3" />
          <button onClick={addGuest} className="rounded-xl bg-[#51265F] px-5 text-white">
            + Add Guest
          </button>
        </div>
        {guests.map((g, i) => (
          <div key={i} className="flex flex-wrap justify-between gap-3 border-b py-4">
            <b>{g.name}</b>
            <select value={g.status} onChange={e => setGuests(old => old.map((x, j) =>
              i === j ? { ...x, status: e.target.value } : x
            ))} className="rounded-lg border p-2 text-sm">
              <option>Confirmed</option><option>Pending</option>
            </select>
          </div>
        ))}
      </div>
    );

    if (active === "Tasks & Checklist") return (
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h3 className="text-xl font-bold text-[#51265F]">Wedding Checklist</h3>
        <p className="mt-2 text-sm text-gray-500">{completed} of {tasks.length} tasks completed</p>
        <div className="my-5 flex gap-2">
          <input value={newTask} onChange={e => setNewTask(e.target.value)}
            onKeyDown={e => e.key === "Enter" && addTask()}
            placeholder="Write a new task" className="min-w-0 flex-1 rounded-xl border p-3" />
          <button onClick={addTask} className="rounded-xl bg-[#51265F] px-5 text-white">Add</button>
        </div>
        {filteredTasks.map(task => (
          <div key={task.id} className="flex items-center justify-between gap-3 border-b py-4">
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" checked={task.done}
                onChange={() => setTasks(old => old.map(t =>
                  t.id === task.id ? { ...t, done: !t.done } : t
                ))} className="h-4 w-4 accent-[#8951A3]" />
              <span className={task.done ? "line-through text-gray-400" : ""}>{task.title}</span>
            </label>
            <button onClick={() => setTasks(old => old.filter(t => t.id !== task.id))}
              className="text-sm text-rose-500">Delete</button>
          </div>
        ))}
      </div>
    );

    if (active === "Events & Timeline") return (
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h3 className="text-xl font-bold text-[#51265F]">Events & Timeline</h3>
        <div className="my-5 flex gap-2">
          <input value={newEvent} onChange={e => setNewEvent(e.target.value)}
            placeholder="Enter event name" className="min-w-0 flex-1 rounded-xl border p-3" />
          <button onClick={addEvent} className="rounded-xl bg-[#51265F] px-5 text-white">Add Event</button>
        </div>
        {events.map(event => (
          <div key={event.name} className="flex justify-between border-b py-4">
            <b><span style={{ color: event.color }}>● </span>{event.name}</b>
            <span className="text-sm text-gray-500">{event.date}</span>
          </div>
        ))}
      </div>
    );

    if (active === "Budget & Expenses") return (
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h3 className="text-xl font-bold text-[#51265F]">Budget & Expenses</h3>
        <p className="mt-5 text-sm text-gray-500">Total budget</p>
        <input type="number" value={budget} onChange={e => setBudget(Math.max(0, Number(e.target.value)))}
          className="mt-2 w-full rounded-xl border p-3" />
        <h3 className="mt-6 text-2xl font-bold">{money(spent)}</h3>
        <p className="text-sm text-gray-500">Total expenses</p>
        {expenses.map((e, i) => (
          <div key={e.name} className="mt-5 flex justify-between gap-3 border-b pb-3 text-sm">
            <span>{e.name}</span>
            <input type="number" value={e.amount}
              onChange={event => setExpenses(old => old.map((x, j) =>
                i === j ? { ...x, amount: Math.max(0, Number(event.target.value)) } : x
              ))}
              className="w-36 rounded-lg border p-2 text-right" />
          </div>
        ))}
      </div>
    );

    const descriptions: Record<string, string> = {
      "Wedding Details": "Manage your wedding information and important details.",
      "Vendors & Services": "Explore and coordinate wedding service providers.",
      "Bookings": "Monitor vendor booking requests and their status.",
      "Documents": "Organize important wedding documents.",
    };

    return (
      <div className="rounded-2xl border border-[#E9DDEF] bg-white p-8">
        <h3 className="text-2xl font-bold text-[#51265F]">{active}</h3>
        <p className="mt-3 text-gray-500">
          {descriptions[active] || "Your workspace is ready."}
        </p>
        <div className="mt-6 rounded-xl bg-[#F1E5F8] p-5 text-[#713B83]">
          This section is ready for further module integration.
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#FAF8FC] text-[#30243A] md:flex">

      <aside className={`${mobileOpen ? "block" : "hidden"} fixed inset-y-0 left-0 z-30 w-64 overflow-y-auto bg-gradient-to-b from-[#51265F] to-[#351743] p-5 text-white md:sticky md:top-0 md:block md:h-screen md:w-[245px] md:shrink-0`}>
        <div className="border-b border-white/20 py-5 text-center">
          <div className="text-3xl text-[#E8C77C]">✧ ♡ ✧</div>
          <h1 className="font-serif text-3xl font-bold">WedEase</h1>
          <p className="mt-2 text-xs tracking-wider text-purple-200">
            WEDDING PLANNING<br />MANAGEMENT SYSTEM
          </p>
        </div>
        <nav className="mt-7 space-y-2">
          {navigation.map(item => (
            <button key={item.name}
              onClick={() => { setActive(item.name); setMobileOpen(false); }}
              className={`flex w-full items-center gap-4 rounded-xl px-4 py-3 text-left text-sm transition ${
                active === item.name
                  ? "bg-[#E7C8F3] font-bold text-[#51265F] shadow"
                  : "text-purple-100 hover:bg-white/10"
              }`}>
              <span className="text-xl">{item.icon}</span>{item.name}
            </button>
          ))}
        </nav>
        <div className="mt-8 border-t border-white/20 pt-5 text-center text-xs text-purple-200">
          WedEase · Version 1.0
        </div>
      </aside>

      <section className="min-w-0 flex-1 p-5 md:p-8">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg bg-[#51265F] px-3 py-2 text-white md:hidden">☰</button>
            <div>
              <p className="text-xs text-gray-500">WEDEASE WORKSPACE</p>
              <h2 className="text-2xl font-bold text-[#51265F]">{active}</h2>
            </div>
          </div>
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="w-full rounded-xl border border-[#E5D8ED] bg-white px-4 py-3 text-sm outline-none focus:border-[#9856B8] sm:w-64" />
        </header>

        {active === "Dashboard" ? dashboard() : otherPage()}

        <footer className="pb-4 pt-10 text-center text-xs text-gray-400">
          WedEase · Wedding Planning Management System · 2026
        </footer>
      </section>
    </main>
  );
}

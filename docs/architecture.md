# Architecture

## The style and why

WedEase is **one deployable app (monolith)**, split into **layers**, with code **packaged by feature** inside each layer, and **events** between features.

| Option | Why we did not choose it |
| --- | --- |
| Layers only, no feature folders | Three people would edit the same folders. Finding all code for one portal would be slow. |
| Microservices or SOA | They need servers, a network and separate deployments. We have one small team, one release and no server. |
| Event-driven for everything | A couple who presses Accept needs an answer now. We call services directly and use events only for side effects. |
| CQRS | Reading and writing use the same small records. Two models would double the code without making anything faster. |
| Hexagonal or clean architecture in full | We took the useful part: services own the interfaces they need and storage implements them. Separate input ports and mappers would only add files. |

The price of our choice: everything is released together, and a mistake in shared code can affect every portal. Import rules and tests reduce that risk.

## Layers

| Layer | Folder | Job | May import |
| --- | --- | --- | --- |
| Presentation | `app`, `features`, `components`, `hooks` | Show data and collect input | services (types), domain, lib, composition |
| Application | `services` | Use cases, permissions and workflows | domain, lib, repository **interfaces** |
| Domain | `domain` | Types and pure rules with no input or output | lib |
| Infrastructure | `repositories`, `data` | Save and load records | domain, lib |
| Composition root | `composition` | Create objects and connect them | everything |

`tests/architecture.test.mts` checks these rules on every run.

## One request from click to screen

1. The couple presses **Accept quotation** in `features/couple`.
2. `CoupleBookingService.acceptQuotation` checks that the booking is theirs, the quotation has not expired and the date is still free.
3. The booking's **State** class decides whether "accept" is allowed.
4. The **Factory** creates the payment plan. Repositories save the records.
5. The service publishes `booking.changed`.
6. Subscribers react: the budget gets an expense, rival requests are declined and the vendor gets a notice.
7. Saving a record also tells every open tab to load again, so the vendor sees the change without a refresh.

## Shared data

- **One wedding.** The couple and an accepted planner work on the same events and tasks.
- **One vendor status.** Registered, under review, approved, rejected or suspended. Search, booking and sign-in all read it, so a suspended vendor disappears everywhere at once.
- **Computed, not stored.** "Blocked" tasks, booked dates, budget totals and ratings are worked out from records, so they cannot be out of date.
- **Snapshots.** A booking keeps the names and price it was made with. Later edits by a vendor do not rewrite it.

## Permissions

The role guard hides a portal from other roles. Every service checks the role and the owner again, because hiding a page is not a permission check. A planner sees a wedding only after the couple accepts.

## Time

Services ask a `Clock` and never read the system date. The demo clock adds saved days to the real date, and tests use a fixed date. `DailyRules` runs when a portal opens and when the clock moves. It expires quotations, flags late payments and sends task reminders. Running it twice changes nothing.

## SOLID, with one example each

- **Single responsibility:** `PriceCalculator` works out prices. `BookingWorkflow` changes bookings. Neither does the other's job.
- **Open/closed:** a new pricing type is one new strategy class and one list entry. Its unit name is added to `pricingUnits`.
- **Liskov:** the same contract test runs against `LocalStorageCollection` and `MemoryCollection`.
- **Interface segregation:** `Needs<"bookings" | "vendors">` gives a service only the collections it uses. The report service gets read-only ones.
- **Dependency inversion:** services depend on `repositories/ports.ts`. Only `composition` names the storage class.

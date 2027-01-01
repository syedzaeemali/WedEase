# Design patterns

For each pattern: the problem, what we did, what else we considered, and what it costs.

## State: booking lifecycle

- **Problem:** a booking has eight statuses. Who may act, and when, is different in each one.
- **Solution:** one class per behaviour in `booking-state.ts`. The base class refuses everything. A state lists only what it allows.
- **Alternative:** a table of allowed moves. We use one (`domain/lifecycle.ts`) for quotations, payments, vendor approval and complaints, where a state only says what comes next. Bookings also have rules about party, date and reason, which a table cannot hold cleanly.
- **Cost:** more classes, and you must open several to see the whole flow.

```mermaid
stateDiagram-v2
  [*] --> requested
  requested --> quoted: vendor quotes
  quoted --> requested: couple counters or quotation expires
  quoted --> accepted: couple accepts
  accepted --> deposit_paid: couple pays deposit
  deposit_paid --> confirmed: vendor confirms
  confirmed --> completed: vendor, on or after the date
  requested --> declined
  quoted --> declined
  requested --> cancelled: couple
  quoted --> cancelled: couple
  accepted --> cancelled
  deposit_paid --> cancelled
  confirmed --> cancelled
```

An expired quotation is a time rule, not a button, so `DailyRules` makes that one move.

## Strategy: pricing units and refunds

- **Problem:** services charge per event, per guest or per hour. Refunds depend on who cancels.
- **Solution:** `QuantityStrategy` and `RefundStrategy` interfaces with small classes. `PriceCalculator` picks the quantity strategy by its unit.
- **Alternative:** a `switch`. It is shorter for three cases, but every new type edits tested code.
- **Cost:** more small classes. The caller must choose the right one.

## Decorator: building a price

- **Problem:** a price may have extras, a surcharge, a discount and tax, in any mix. The couple must see each line.
- **Solution:** each wrapper adds one line and its amount. Wrapping order is the calculation order: base, extras, surcharge, discount, tax.
- **Alternative:** one formula. It gives a total but cannot list lines without repeating itself.
- **Cost:** order matters. `PriceCalculator` is the only place that wraps, so the order cannot differ between screens.

## Composite: bundles

- **Problem:** the Grand Wedding bundle contains other bundles, and each level has its own discount.
- **Solution:** a single service and a bundle share one interface: `getPrice()` and `getServices()`.
- **Alternative:** copy all services into each bundle. Then a change to a small bundle must be repeated by hand.
- **Cost:** a bundle could contain itself. `buildBundle` refuses that.

## Chain of Responsibility: booking checks

- **Problem:** a request must pass approval, availability, capacity and budget checks, in that order, and stop at the first failure.
- **Solution:** one class per check, linked in `createBookingChecks`.
- **Alternative:** a list of functions. It is close to this and also fine. The chain keeps the "stop here or pass on" choice inside each link.
- **Cost:** the order is important and is visible only where the chain is built.

## Observer: events and live screens

- **Problem:** accepting a quotation affects the budget, rival requests, notices and other tabs.
- **Solution:** `EventBus` carries facts such as `booking.changed`. Subscribers react. `useLiveData` watches saved data and loads again.
- **Alternative:** call each service directly. The booking service would then know about everything.
- **Cost:** the flow is harder to follow. All subscribers are in `subscribers.ts` and are registered in one file.

## Adapter: browser storage

- **Problem:** `localStorage` stores text under a key and can hold old or damaged data. Services need typed records.
- **Solution:** `LocalStorageCollection` turns the storage API into our `CollectionRepository` interface and checks each record it reads.
- **Alternative:** call `localStorage` in services. Tests would then need a browser.
- **Cost:** one more layer between a service and its data.

## Simple Factory: bookings, payment plans and template tasks

- **Problem:** a new booking needs an ID, a first status, timestamps and name snapshots. A payment plan must add up exactly.
- **Solution:** `createBooking`, `createPaymentPlan` and `createTemplateTasks`.
- **Alternative:** Factory Method or Abstract Factory. They help when subclasses choose the product. We have one kind of booking. Task templates differ only in data, so they are JSON, and a new event type is one new entry.
- **Cost:** a simple factory is edited when the product changes.

## Repository

- **Problem:** we want to replace browser storage with a server later.
- **Solution:** services see only the interfaces in `ports.ts`.
- **Cost:** whole collections are loaded and filtered in memory. That is fine for demo data. A server version needs query methods.

## Patterns we left out

- **Singleton:** the composition root creates one object of each kind. A global `getInstance()` would hide dependencies and make tests share data.
- **Facade:** `createCoupleServices` returns the services as they are. A class that only repeats their methods would add nothing.
- **Template Method:** task templates differ in data, not in steps.

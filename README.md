# WedEase

WedEase is a wedding planning web app with four portals: Couple, Vendor, Planner and Admin. It is built with Next.js App Router, React, TypeScript and Tailwind CSS for CS-414 Software Design and Architecture.

It is a front-end prototype. There is no server: seed records come from JSON files and changes are saved in the browser.

## Run it

You need [Node.js](https://nodejs.org) 22.6 or later and an internet connection for the first install and build.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Press `Ctrl+C` to stop.

For the faster production version, compile it once and start it:

```bash
npm run build
npm start
```

## Demo accounts

These accounts are only for the local demo. Every account uses the password `WedEase-demo-1`.

| Role | Email | What it shows |
| --- | --- | --- |
| Couple | `couple-ayesha@wedease.example` | A wedding with events, guests, bookings at every stage and a planner |
| Couple | `couple-hina@wedease.example` | A nearly empty wedding without a planner |
| Vendor | `wildflower@wedease.example` | A new request, a calendar and a complaint |
| Vendor | `noor@wedease.example` | A quotation waiting for the couple |
| Vendor | `petals@wedease.example` | Cannot sign in until an admin approves it |
| Planner | `planner-sana@wedease.example` | Plans Ayesha and Ali's wedding |
| Planner | `planner-bilal@wedease.example` | Has no weddings yet |
| Admin | `admin@wedease.example` | Approvals, accounts, reports and the audit log |

Each browser tab has its own sign-in, so you can be the couple in one tab and the vendor in another. **Reset demo data** on the sign-in page restores everything.

The **demo clock** in the header moves the whole app forward by 1 or 7 days. Use it to show an expired quotation, an overdue payment or a task reminder.

| Couple: a quotation to answer | Vendor: writing a quotation |
| --- | --- |
| ![Couple bookings](docs/screenshots/couple-bookings.png) | ![Vendor bookings](docs/screenshots/vendor-bookings.png) |
| **Planner: one wedding** | **Admin: reports** |
| ![Planner wedding](docs/screenshots/planner-wedding.png) | ![Admin reports](docs/screenshots/admin-reports.png) |

## Architecture in one picture

```mermaid
flowchart TD
  subgraph Presentation
    app["app: routes"] --> features["features: screens by portal"]
    features --> ui["components/ui and hooks"]
  end
  features --> composition["composition: connects everything"]
  composition --> services
  subgraph Application
    services["services: use cases"] --> bus["event bus"]
    bus --> subscribers["subscribers: budget, rivals, guests, notices, audit"]
  end
  services --> domain["domain: types and pure rules"]
  services -. "interfaces only" .-> ports["repositories/ports"]
  subgraph Infrastructure
    storage["LocalStorageCollection"] -- implements --> ports
    seeds["data/*.json"] --> storage
  end
  composition --> storage
```

WedEase is a **layered monolith, packaged by feature, with events inside it**. A screen calls a service. A service checks the rules and saves through an interface. It then publishes what happened, and other parts react. `tests/architecture.test.mts` fails if a file breaks these import rules.

More: [architecture and the choices behind it](docs/architecture.md).

## Patterns

| Pattern | Family | Where | Without it |
| --- | --- | --- | --- |
| State | Behavioural | `services/booking/booking-state.ts` | Every button and service would repeat `if (status === ...)`. Forgetting one check would let a couple cancel a finished booking. |
| Strategy | Behavioural | `services/pricing/quantity-strategy.ts`, `refund-strategy.ts` | A new pricing type would mean editing one growing `switch` used by search, booking and bundles. |
| Chain of Responsibility | Behavioural | `services/booking/booking-checks.ts` | One long method would mix approval, dates, capacity and budget, so no rule could be added or reordered safely. |
| Observer | Behavioural | `services/events/`, `hooks/use-live-data.ts` | The booking service would call the budget, notices, rivals and audit itself, and would change whenever one of them changes. |
| Decorator | Structural | `services/pricing/price.ts` | Extras, surcharge, discount and tax would need a class for each combination, or one formula that cannot explain its lines. |
| Composite | Structural | `services/pricing/bundle-price.ts` | A bundle inside a bundle would need special code everywhere a price is shown. |
| Adapter | Structural | `repositories/shared/local-storage-collection.ts` | Services would depend on browser storage, which needs text, key names and storage events. |
| Simple Factory | Creational | `services/booking/booking-factory.ts`, `services/wedding/task-template-factory.ts` | Each caller would build bookings and payment plans by hand, and instalments might not add up to the price. |
| Repository | Architectural | `repositories/ports.ts` | Moving to a real server would change every service instead of one file. |

More: [each pattern with its alternatives and trade-offs](docs/design-patterns.md).

## Checks

```bash
npm run lint
npm run build
npm test
```

`npm test` runs the whole app in memory with the same services, event subscribers and seed files as the browser.

## Documentation

- [Architecture](docs/architecture.md)
- [Design patterns](docs/design-patterns.md)
- [Requirements: where each one is](docs/requirements.md)
- [Demo script](docs/demo-script.md)
- [Team: who owns which files](docs/team/file-ownership.md)

## Limits

- Data stays in one browser. Two tabs that save the same record at the same moment can overwrite each other, because there is no server to lock it.
- Sign-in runs in the browser. It shows roles and guards, but a person with developer tools can change saved data. Real protection needs a server.
- Payments are simulated. No email, SMS or push message is sent.

# WedEase architecture

WedEase uses a **feature-oriented modular structure with layered separation**. Code is grouped by feature (couple, vendor, booking, planner, admin, auth), and each feature is split into the same four layers.

## Layers

```mermaid
flowchart TD
  P["Presentation<br/>src/app, src/features/*/components, src/components/ui"]
  A["Application<br/>src/services/*"]
  D["Domain<br/>src/features/*/model.ts, booking-lifecycle.ts"]
  I["Infrastructure<br/>src/repositories/*"]
  S[("localStorage and<br/>sessionStorage")]
  C["Composition root<br/>src/composition/repositories.ts"]
  P --> A
  P --> D
  A --> D
  A -->|"uses interfaces"| R["CollectionRepository, SessionRepository"]
  I -.->|"implements"| R
  I --> S
  C -->|"creates"| I
  P --> C
```

| Layer | Responsibility | Must not do |
| --- | --- | --- |
| Presentation | Render pages, hold form state, show errors | Contain business rules or call `localStorage` |
| Application | Run one use case: check the role and owner, validate, save | Know about React or browser storage |
| Domain | Types, pure calculations and booking status rules | Know about screens or storage |
| Infrastructure | Read and write records, check saved JSON | Contain business rules |

Pages use small hooks (`useVendorPortal`, `useCoupleMarketplace`, `usePlannerPortal`, `useAdminPortal`) that build the services for the signed-in user. The hooks take their repositories from the composition root, which is the only place that chooses `LocalStorageCollection` for shared records.

Domain types sit in `src/features/<feature>/model.ts`, next to the screens that use them. They import nothing from React, so services and tests can use them.

## Components

```mermaid
flowchart LR
  subgraph Portals
    CP["Couple Portal<br/>/couple"]
    VP["Vendor Portal<br/>/vendor"]
    PP["Planner Portal<br/>/planner"]
    AP["Admin Portal<br/>/admin"]
  end
  AU["Authentication<br/>AuthProvider, RoleGuard"]
  MK[("Vendors, services,<br/>packages")]
  BK[("Bookings")]
  US[("Users")]
  PL[("Clients, planner<br/>events and tasks")]
  AU --> CP & VP & PP & AP
  AU --> US
  VP -->|"edits"| MK
  CP -->|"reads"| MK
  CP -->|"creates, cancels"| BK
  VP -->|"changes status"| BK
  PP -->|"reads client bookings"| BK
  PP --> PL
  AP -->|"active or inactive"| US & MK
  AP -->|"reads for reports"| BK
```

## Why this architecture

| Architecture | Core idea | Compared with WedEase |
| --- | --- | --- |
| Layered | Presentation, business logic and data access are separate | **Implemented.** This is the main structure. |
| Feature-oriented modules | Code is grouped by business feature | **Implemented.** Each member owns separate feature folders. |
| Clean | Dependencies point towards business rules | Partly similar: services depend on interfaces, not on storage. We do not have the full set of rings or presenters. |
| Hexagonal | The core talks to the outside through ports and adapters | Partly similar: `CollectionRepository` acts as a port and `LocalStorageCollection` as an adapter. The UI side has no formal ports. |
| MVC | A controller handles input between Model and View | Not implemented. React components handle their own events. |
| MVP | A presenter controls a passive view | Not implemented. No presenter interface exists. |
| MVVM | A ViewModel exposes state and commands to the View | Similar in one place: `useCoupleWorkspace` exposes state and actions. There is no two-way binding, so we do not claim MVVM. |

The layered design costs a few more files for each feature. In return, business rules are tested without a browser, and storage can be replaced without rewriting the services.

## Data rules

- Records are linked with stable IDs, never with display names.
- Shared records exist once. The Couple Portal reads the same services and packages that the Vendor Portal edits.
- A booking keeps a snapshot of names and price, so later edits do not change past bookings.
- Calendar dates are `YYYY-MM-DD` in local time. Timestamps are ISO strings in UTC.
- Prices are whole rupees.
- Saved JSON is checked before use. Damaged data causes an error message and is not overwritten.

## Limits

- `localStorage` belongs to one browser. It is not a shared database.
- A person can edit `localStorage` with developer tools. Real protection needs a server that repeats the role and ownership checks.
- Two tabs that save at exactly the same moment could overwrite each other. A database transaction would solve this.

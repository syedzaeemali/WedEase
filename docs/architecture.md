# WedEase architecture and design notes

## Architecture for this feature

WedEase stays frontend-only. It uses JSON as the starter data source and browser `localStorage` for saved changes. There is no Firebase, Supabase, API server, or external database in this design.

```text
Next.js route (server component)
        ↓
Couple feature UI (client components)
        ↓
useCoupleWorkspace (UI/controller boundary)
        ↓
CouplePlanningService (business rules)
        ↓
CoupleWorkspaceRepository (interface)
        ↓
LocalStorageCoupleWorkspaceRepository
        ↓
Browser localStorage

JSON seed → repository when this browser has no saved workspace

Vendor bundles / complaint UI
        ↓
useCoupleWorkspace (composition point)
        ↓
CoupleEngagementService (bundle and complaint rules)
        ↓
CoupleEngagementRepository (interface)
        ↓
LocalStorageCoupleEngagementRepository
        ↓
Separate versioned localStorage key

packages.json → bundle catalog; initial-engagement.json → first-use state
```

### File map

- `src/app/layout.tsx` sets document metadata, fonts, and global styling.
- `src/app/page.tsx` redirects `/` to `/couple`.
- `src/app/couple/page.tsx` is a small App Router server entry point.
- `src/features/couple/couple-portal.tsx` composes the interactive portal.
- `src/features/couple/components/` contains the profile, event, and guest views; `src/components/ui/panel.tsx` provides a shared panel/metric primitive.
- `src/features/couple/use-couple-workspace.ts` is the composition point: it injects the localStorage repository into the service and exposes state plus named actions to UI components.
- `src/features/couple/components/vendor-services-manager.tsx` composes bundle selection and complaint filing views for the Couple Portal.
- `src/features/couple/engagement-model.ts` defines bundle pricing, selection, and complaint data types plus a pure bundle-price calculation.
- `src/services/couple/couple-engagement-service.ts` validates package IDs and complaint input, creates complaint records, and owns the async state changes.
- `src/repositories/couple/local-storage-engagement-repository.ts` persists package selection and complaints behind their own repository contract and versioned storage key.
- `src/data/couple/packages.json` is the sample package catalog; `src/data/couple/initial-engagement.json` is the first-use state for these features.
- `src/services/couple/couple-planning-service.ts` validates wedding, event, guest, table, task, and budget changes before saving.
- `src/repositories/couple/local-storage-workspace-repository.ts` implements the storage contract and reports malformed or unavailable browser storage.
- `src/data/couple/initial-workspace.json` is the sample workspace loaded on a browser with no saved copy.
- `src/features/couple/model.ts` defines the domain types and pure calculations, including confirmed meal quantities by event.
- `tests/couple-planning-service.test.mts` and `tests/couple-engagement-service.test.mts` test service rules and storage adapters without a browser.

## Why these boundaries

- The route file stays server-side because it does no interactive work. The Couple feature is client-side because forms and task controls need React state.
- UI components submit typed values and call named actions. They do not know the storage key or use `localStorage` directly.
- The service owns validation and business rules. For example, the service rejects event capacity greater than table seats, guest assignments beyond an event's capacity, and table assignments beyond a table's seat count.
- The repository owns JSON serialization and browser storage errors. The service depends on its interface, so tests can use an in-memory implementation and a different storage adapter could be added later.
- A small injectable delay makes the async service behavior visible in this frontend demo; it is not a claim about real network latency.
- Package selection and complaints use a separate storage key. This keeps their lifecycle and validation separate from the existing wedding, guest, and task record, so adding these features does not invalidate a couple's saved workspace.
- Bundle price math is a pure domain calculation: add listed service prices, calculate the configured percentage discount, then subtract the discount. Components render the result but do not own pricing rules.
- Complaint submission validates the vendor name, category, and description in the service. A new complaint starts as `Open`, stores its submission time, and is listed for the couple. Admin review/status updates are not claimed until the Admin integration exists.
- The package catalog is demo seed data. Selecting a package saves a preferred bundle only; it does not reserve vendors or create a booking/payment.
- Vendor listings and rates are illustrative static data. Estimates are comparisons only and do not establish vendor availability or a booking.
- Wedding profile editing manages one active workspace. Creating and switching among multiple independent weddings needs a multi-workspace data model and migration UI and is not implemented.
- The task view shows upcoming and overdue deadlines in the app. It does not send notifications while the app is closed.

## Patterns currently implemented

| Pattern or technique | Evidence | What we can claim |
| --- | --- | --- |
| Repository Pattern | `CoupleWorkspaceRepository` and `LocalStorageCoupleWorkspaceRepository` | Storage operations are hidden behind a contract. |
| Service Layer Pattern | `CouplePlanningService` | Business validation is kept out of view components. |
| Dependency Injection | `useCoupleWorkspace` constructs the service with a repository; tests inject an in-memory repository | The service depends on the repository interface, not the browser storage class. |
| Factory Method | `TaskTemplateFactory` | An event template creates tasks with generated IDs, deadlines, and prerequisites. |
| State | `TaskLifecycle` and task state classes | Allowed task transitions depend on current state and prerequisite status. |
| Strategy | `VendorPricingStrategyRegistry` (flat, per-guest, per-hour) | Vendor estimates vary by pricing model without pricing branches in the UI. |
| Composite | `BundlePriceComposite` and `ServicePriceLeaf` | A package totals child service prices through the same price-component contract. |
| App Router and Server/Client composition | `src/app/couple/page.tsx` imports a client feature | Framework route composition, not a GoF pattern. |
| Component composition and custom hook | Couple feature components and `useCoupleWorkspace` | React organization techniques, not counted as GoF patterns. |

The Couple feature demonstrates six named patterns across creational, structural, and behavioral families: Repository, Service Layer, Factory Method, Composite, State, and Strategy. Dependency Injection is also used as an architectural technique. App Router, custom hooks, and component composition are not counted as GoF patterns. Composite is a small package/service tree; explain that scope clearly in a viva.

Vendor estimates use Strategy because the catalog contains interchangeable flat, per-guest, and per-hour rates. Bundle totals use Composite because each package groups service price leaves through a common price-component contract.

## SOLID and related principles

- **S — Single Responsibility:** route composition, view rendering, business state coordination, validation, and storage are in separate modules. Each view is focused on one workflow.
- **O — Open/Closed:** adding a repository adapter does not require changing the service. The app still needs edits when a new business rule is introduced, so this is a useful seam rather than a blanket claim.
- **L — Liskov Substitution:** the in-memory test repository and localStorage adapter follow the same repository contract. Keep behavior compatible as another adapter is added.
- **I — Interface Segregation:** the repository contract is small and specific to loading/saving this workspace. This does not yet establish all the role-specific service interfaces the whole team may need.
- **D — Dependency Inversion:** the planning service depends on `CoupleWorkspaceRepository`; the UI never constructs a storage implementation directly.
- **D — Dependency Inversion (engagement features):** `CoupleEngagementService` depends on the `CoupleEngagementRepository` interface; the hook is the composition point that supplies the localStorage adapter.
- **Law of Demeter:** UI code calls named actions with values/IDs instead of navigating through repository/storage objects. This is a local boundary rule, not proof about every future module.
- **SRP (engagement features):** the package selector renders options, the engagement service validates state changes, the repository serializes storage, and the model calculates prices. Complaint form state stays in the UI; complaint rules stay in the service.
- **ISP (engagement features):** `CoupleEngagementRepository` contains only load/save operations for this feature's state. It does not make the package/complaint service depend on the wider wedding-workspace API.
- **DRY:** totals and catering quantities are calculated in pure model functions; capacity rules have one service owner.
- **KISS/YAGNI:** one browser storage adapter is enough for this frontend requirement; no server/database abstraction is added without a real need.

We should describe SOLID as demonstrated in this feature, not claim every SOLID principle is fully proven across the complete team project.

## Data behavior and limits

- The JSON file supplies starter data only when the current browser has no saved workspace.
- Changes persist in that browser's localStorage. They do not sync to another browser, computer, or teammate automatically.
- Deleting an event removes that event from guest attendance and seating records, preventing dangling IDs.
- Event capacity is the maximum number of non-declined assigned guests. Table capacity applies to assigned seats. Pending guests reserve event/table capacity in this prototype.
- Catering counts include confirmed guests only and are grouped per event and meal preference.
- Bundle selection and complaint records are kept under `wedease.couple-engagement.v1`, separate from `wedease.couple-workspace.v1`. Resetting or changing one data shape does not silently rewrite the other.
- Complaint submission satisfies the Couple-side filing flow. Admin review, cross-portal status updates, and vendor notifications remain integration work.
- Seeded package prices are illustrative local data. Selection is not a vendor booking, price quote, or payment commitment.
- Authentication, role guards, vendor integration, quotations, and payments remain team integration work.

## Vendor Portal

`/vendor` follows the same boundaries as the Couple feature: `VendorPortal` → `useVendorWorkspace` → `VendorWorkspaceService` → `VendorWorkspaceRepository` → `LocalStorageVendorWorkspaceRepository`.

- `src/features/vendor/` holds the domain model, hook, and profile/service views.
- `src/services/vendor/vendor-workspace-service.ts` validates profile contact details and services: whole-rupee prices above zero and unique service names.
- `src/repositories/vendor/local-storage-vendor-repository.ts` saves under `wedease.vendor-workspace.v1`, separate from the couple keys.
- `src/data/vendor/initial-workspace.json` is illustrative first-use data for one vendor.
- Hidden services are only marked as hidden. Showing active services to couples, booking requests, quotations, and vendor sign-in remain integration work.

## Tests

The built-in Node test runner covers profile validation, event/table constraints, guest updates and event cleanup, catering counts, and localStorage repository behavior. UI accessibility and full browser workflow coverage still need separate verification.

# Shared contracts and booking flow

The TypeScript types are the source of truth. Agree a change with every consumer before editing them.

| Contract | Type | Provided by | Used by |
| --- | --- | --- | --- |
| Identity | `Identity` in `src/features/auth/model.ts` | Aqib | Everyone |
| Vendor profile | `VendorProfile`, `PublicVendor` in `src/features/vendor/model.ts` | Aiman | Zaeem, Aqib |
| Service | `VendorService` | Aiman | Zaeem |
| Package | `PricingPackage` | Aiman | Zaeem |
| Booking | `Booking`, `BookingRequestInput` in `src/features/booking/model.ts` | Zaeem creates, Aiman changes status | Everyone |
| Listing status | `VendorProfile.status` | Aqib (admin) changes it | Aiman, Zaeem |

## Fields

- **Public vendor:** `id`, `businessName`, `category`, `city`, `description`. Owner name, email and phone stay private.
- **Service:** `id`, `vendorId`, `name`, `category`, `description`, `startingPrice`, `unit` (`per event`, `per guest`, `per hour`), `available`.
- **Package:** `id`, `vendorId`, `serviceId`, `name`, `description`, `price`, `features`, `duration`. The price is fixed for the whole package.
- **Booking:** the IDs of the vendor, couple, service and optional package; name snapshots; `totalPrice`; `quantity`; `eventDate`; `status`; `statusReason`; `cancelledBy`; `createdAt`; `updatedAt`.

`eventDate` is `YYYY-MM-DD` in local time. Timestamps are UTC ISO strings.

## Booking status

```mermaid
stateDiagram-v2
  [*] --> pending: Couple sends request
  pending --> confirmed: Vendor accepts
  pending --> rejected: Vendor rejects (reason)
  pending --> cancelled: Couple cancels
  confirmed --> completed: Vendor, on or after event date
  confirmed --> cancelled: Couple, or vendor with reason
  rejected --> [*]
  completed --> [*]
  cancelled --> [*]
```

Every other change is refused by `transitionBooking` in `src/services/booking/booking-lifecycle.ts`.

## Couple to vendor sequence

```mermaid
sequenceDiagram
  actor C as Couple
  participant BR as BookingRequestService
  participant P as Pricing strategy
  participant F as BookingFactory
  participant B as Bookings repository
  participant VB as VendorBookingService
  actor V as Vendor
  C->>BR: request(vendor, service, package, date, quantity)
  BR->>BR: Check date, vendor, service, package and duplicates
  BR->>P: Work out price (when no package is chosen)
  BR->>F: create(...)
  F-->>BR: Pending booking with price snapshot
  BR->>B: save
  B-->>V: Booking list refreshes
  V->>VB: changeStatus(id, "accept")
  VB->>VB: Check owner, status and date conflict
  VB->>B: save
  B-->>C: My Bookings shows "confirmed"
```

## Authentication dependency

`useVendorPortal` calls `useIdentity()` and passes the identity to each vendor service. `requireVendorId(identity)` returns the vendor ID or throws `AccessDeniedError`. The Vendor Portal has no sign-in code of its own.

## Prototype limit

Both portals share data because they run in the same browser. For different devices, replace `LocalStorageCollection` with an adapter that calls a server API, and repeat the role, ownership and status checks on that server.

# Couple Portal architecture

Owner: Zaeem

## Pages

| Route | Purpose |
| --- | --- |
| `/couple` | Dashboard: figures, tasks, events, budget and latest bookings |
| `/couple/details` | Wedding name, date, venue and city |
| `/couple/events`, `/couple/guests` | Events, RSVPs, tables and meals |
| `/couple/vendors`, `/couple/vendors/[vendorId]` | Browse, filter, compare, view details and request a booking |
| `/couple/bookings` | My Bookings: status, next step and cancellation |
| `/couple/packages` | Bundled package choice and vendor complaints |
| `/couple/budget`, `/couple/tasks` | Budget and checklist |

## Structure

```mermaid
flowchart TD
  L["app/couple/layout.tsx"] --> G["RoleGuard role=couple"] --> SH["CoupleShell"]
  SH --> WP["CoupleWorkspaceProvider"] --> PG["Couple pages"]
  PG --> CPS["CouplePlanningService"] --> WR["CoupleWorkspaceRepository"]
  PG --> VDS["VendorDirectoryService"] --> PS["VendorPricingStrategyRegistry"]
  PG --> BRS["BookingRequestService"] --> PS
  BRS --> BF["BookingFactory"]
  PG --> CES["CoupleEngagementService"] --> ER["CoupleEngagementRepository"]
  VDS --> CR["CollectionRepository records"]
  BRS --> CR
```

- `CoupleWorkspaceProvider` loads the wedding plan once and shares it with every couple page.
- The plan is saved under a key that ends with the couple's user ID, so two couples in one browser have separate plans.
- `VendorDirectoryService` only reads. It returns public vendor fields, without the owner name, email or phone.
- `CoupleEngagementService` saves the preferred package and complaints. Bundle prices use the Composite pattern in `engagement-model.ts`. Choosing a package does not create a booking, and complaints are not sent to the Admin Portal yet.
- `BookingRequestService` works out the price from the vendor's saved record. The screen cannot send a price.

## Business rules

- Event capacity cannot be greater than its table seats, and a table cannot hold more guests than its seats.
- A blocked task cannot start until the tasks it depends on are done.
- A booking needs an active vendor, an available service, a valid package (if chosen) and a date that has not passed.
- The same couple cannot send two pending requests for the same service and date.
- Deleting an event removes its guest, table and meal links. Its tasks stay as general tasks.

The booking sequence is in [Shared contracts and booking flow](../integration/vendor-integration.md).

## Screenshots

[Dashboard](../screenshots/couple-dashboard.png) · [Vendor browsing](../screenshots/couple-vendors.png) · [Vendor details and booking](../screenshots/couple-vendor-booking.png) · [Pending booking](../screenshots/couple-bookings-pending.png) · [Confirmed booking](../screenshots/couple-bookings-confirmed.png)

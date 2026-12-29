# Vendor Portal architecture

Owner: Aiman

## Pages

| Route | Purpose |
| --- | --- |
| `/vendor` | Dashboard: booking and service figures, recent bookings, quick actions |
| `/vendor/profile` | View and edit the business profile |
| `/vendor/services` | Create, edit, delete and set availability |
| `/vendor/pricing` | Create, edit and delete packages |
| `/vendor/bookings` | Filter, view details, accept, reject, complete and cancel |
| `/vendor/settings` | Account details and listing status |

## Chosen architecture

The module uses a feature-oriented structure with layered separation. It fits because each layer changes for a different reason: screens change with the design, rules change with the business, and storage may later change to an API.

```mermaid
flowchart TD
  subgraph Presentation
    PG["app/vendor pages"] --> VC["features/vendor/components"]
    VC --> H["useVendorPortal hook"]
  end
  subgraph Application
    H --> PSV["VendorProfileService"]
    H --> SC["ServiceCatalogService"]
    H --> PK["PackageService"]
    H --> VB["VendorBookingService"]
  end
  subgraph Domain
    M["VendorProfile, VendorService, PricingPackage"]
    BL["Booking and booking-lifecycle"]
  end
  subgraph Infrastructure
    RI["CollectionRepository interface"]
    LS["LocalStorageCollection"] -.->|implements| RI
  end
  PSV & SC & PK --> M
  VB --> BL
  PSV & SC & PK & VB --> RI
```

The dependency direction is screen → service → repository interface. A service never imports React or `localStorage`.

## Data relationships

```mermaid
erDiagram
  VENDOR_PROFILE ||--o{ VENDOR_SERVICE : offers
  VENDOR_SERVICE ||--o{ PRICING_PACKAGE : has
  VENDOR_PROFILE ||--o{ BOOKING : receives
  VENDOR_SERVICE ||--o{ BOOKING : "is requested in"
  PRICING_PACKAGE |o--o{ BOOKING : "may be chosen in"
  VENDOR_SERVICE {
    string id
    string vendorId
    number startingPrice
    string unit
    boolean available
  }
  PRICING_PACKAGE {
    string id
    string serviceId
    number price
    string duration
  }
  BOOKING {
    string id
    string coupleId
    string status
    number totalPrice
  }
```

## Business rules

| Rule | Where |
| --- | --- |
| A vendor sees and changes only its own records | `requireVendorId` and owner checks in every vendor service |
| A vendor cannot change its ID or listing status | `VendorProfileService.updateProfile` |
| Service names are unique for each vendor | `ServiceCatalogService` |
| A service with packages or open bookings cannot be deleted | `ServiceCatalogService.delete` |
| A package belongs to one of the vendor's own services | `PackageService` |
| Packages of an unavailable service cannot be booked | `BookingRequestService` |
| Rejecting, or cancelling a confirmed booking, needs a reason | `booking-lifecycle.ts` |
| A service has at most one confirmed booking for each date | `VendorBookingService.changeStatus` |
| Finished bookings stay in history | No service deletes a booking |

## Trade-offs

- There are more files than in a single page component, but each rule has one place and one test.
- One generic `CollectionRepository<T>` replaces separate repository classes for services, packages and bookings, because they need the same operations.
- Storage is local to the browser. It suits a demo but is not a multi-user database.

## Screenshots

[Dashboard](../screenshots/vendor-dashboard.png) · [Profile](../screenshots/vendor-profile.png) · [Services](../screenshots/vendor-services.png) · [Packages](../screenshots/vendor-packages.png) · [Booking request](../screenshots/vendor-booking-pending.png) · [Accepted booking](../screenshots/vendor-booking-accepted.png)

# SOLID principles in WedEase

Each example names real code. The last column says where the example stops being true.

| Principle | Meaning | Main example | Limit |
| --- | --- | --- | --- |
| **S**ingle Responsibility | One reason to change | `VendorBookings` shows the screen, `VendorBookingService` runs the use case, `booking-lifecycle.ts` holds status rules, `LocalStorageCollection` saves data | `CouplePlanningService` is large: it covers events, guests, tasks and budget |
| **O**pen/Closed | Extend without editing stable code | A new pricing rule is a new `VendorPricingStrategy` class added to the registry | The `PricingUnit` type also needs the new unit name |
| **L**iskov Substitution | An implementation can replace another | `LocalStorageCollection` and `MemoryCollection` pass the same contract tests | Only `LocalStorageCollection` survives a refresh; the interface does not promise that |
| **I**nterface Segregation | Small interfaces | `ReadRepository`, `WriteRepository` and `ChangeSource` are separate; `CoupleDirectory` gives planners one method | Some services receive a full read/write repository because they need both |
| **D**ependency Inversion | Depend on abstractions | Services receive `CollectionRepository`; `src/composition/repositories.ts` chooses the real class | React hooks import the composition root directly |

## Single Responsibility

Accepting a booking passes through four parts:

1. `src/features/vendor/components/vendor-bookings.tsx` shows the button and message.
2. `src/services/vendor/vendor-booking-service.ts` checks the owner and the date, then saves.
3. `src/services/booking/booking-lifecycle.ts` decides whether the change is allowed.
4. `src/repositories/shared/local-storage-collection.ts` writes the record.

A design change affects only the first part, and a storage change affects only the last.

## Open/Closed

`src/services/couple/vendor-pricing-strategy.ts`

```ts
class PerGuestStrategy implements VendorPricingStrategy {
  readonly unit = "per guest" as const;
  getQuantity(context: PricingContext): number {
    return context.guestCount;
  }
}
```

Search and booking call `registry.quote(...)`. They do not change when a strategy is added.

## Liskov Substitution

`tests/collection-repository.test.mts` runs the same three tests against both classes:

```ts
const implementations = {
  LocalStorageCollection: () => makeBrowser().open(),
  MemoryCollection: () => new MemoryCollection(seed),
};
```

All service tests use `MemoryCollection`, while the app uses `LocalStorageCollection`, and no service code changes.

## Interface Segregation

`src/repositories/shared/collection-repository.ts`

```ts
export interface ReadRepository<T extends Entity> {
  list(): Promise<T[]>;
  getById(id: string): Promise<T | null>;
}
```

`VendorDirectoryService` and `ReportService` accept only `ReadRepository`, so they cannot change records. `AuthService` also receives read-only users and credentials.

## Dependency Inversion

```ts
constructor(identity: Identity, bookings: CollectionRepository<Booking>, now: () => Date = () => new Date())
```

`VendorBookingService` knows the interface, not the storage class. The clock is passed in too, so tests can choose the date.

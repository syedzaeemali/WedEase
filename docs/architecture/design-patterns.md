# Design patterns in WedEase

Only patterns that exist in the code are listed.

## Gang of Four patterns

| Pattern | Family | Where | Why it is used | Trade-off |
| --- | --- | --- | --- | --- |
| Strategy | Behavioural | `services/couple/vendor-pricing-strategy.ts` | Per event, per guest and per hour prices are different rules behind one interface | Three small classes instead of one `switch` |
| State | Behavioural | `services/couple/task-lifecycle.ts` | Each task state class decides which actions it allows | More classes than a simple table |
| Observer | Behavioural | `repositories/shared/change-notifier.ts`, `local-storage-collection.ts`, `hooks/use-live-data.ts` | Screens reload when a record changes, also in another tab | Subscribers must unsubscribe; `useLiveData` does this |
| Adapter | Structural | `repositories/shared/local-storage-collection.ts` | Turns the browser's text storage into typed `CollectionRepository` records | One extra layer over the browser API |

## Other patterns

| Pattern | Where | Why it is used |
| --- | --- | --- |
| Factory (simple factory) | `services/booking/booking-factory.ts`, `services/couple/task-template-factory.ts` | New records always get an ID, a first status and correct starting values |
| Repository | `repositories/shared/collection-repository.ts` and its implementations | Services work with records without knowing where they are saved |
| Service Layer | `services/*` | Each use case has one entry point with its rules |
| Dependency Injection and composition root | Service constructors, `composition/repositories.ts` | Tests can pass memory repositories and fixed dates |

Our factories are **simple factories**: one class with a `create` method. They are not the GoF Factory Method, which needs subclasses that override a creation method.

## What we do not claim

- `booking-lifecycle.ts` is a **transition table**, not the State pattern. The booking has four actions with short rules, so one table is easier to read than five classes.
- React Context, hooks and component composition are React techniques, not GoF patterns.
- Singleton is not claimed. The composition root creates one object of each repository, but the classes do not enforce it.

## How Observer works here

```mermaid
sequenceDiagram
  participant V as Vendor tab
  participant LV as LocalStorageCollection (vendor tab)
  participant LS as localStorage
  participant LC as LocalStorageCollection (couple tab)
  participant C as useLiveData (couple tab)
  C->>LC: subscribe(refresh)
  V->>LV: save(booking)
  LV->>LS: setItem
  LV-->>V: notify listeners in this tab
  LS-->>LC: browser "storage" event
  LC-->>C: refresh()
  C->>LC: list()
```

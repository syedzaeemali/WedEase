# Requirements

Where each requirement of the brief is in the app and in the code. Service paths start at `src/services`.

## Couple

| # | Requirement | Screen | Service |
| --- | --- | --- | --- |
| C1 | Register, sign in, sign out, update profile | Create an account, Wedding details | `auth/` |
| C2 | Wedding with several events | Wedding details, Events | `wedding/event-service.ts` |
| C3 | Guests, RSVP, events, tables and capacity | Guests | `wedding/guest-service.ts` |
| C4 | Meals, and confirmed guests feed the catering quantity | Guests, vendor request form | `events/subscribers.ts` (`followGuestCount`) |
| C5 | Search, filter and compare vendors | Vendors | `marketplace/vendor-directory-service.ts` |
| C6 | Request, quotation, accept, counter, reject | My bookings | `booking/couple-booking-service.ts` |
| C7 | Deposit and instalments (simulated) | My bookings | `booking/booking-factory.ts` |
| C8 | Budget by category, expenses, warning | Budget, Dashboard | `wedding/budget-service.ts` |
| C9 | Task templates, deadlines, dependencies | Tasks | `wedding/task-service.ts` |
| C10 | Dashboard | Dashboard | several |
| C11 | Bundles at a discount | Bundles | `marketplace/bundle-service.ts` |
| C12 | Review after the event | My bookings | `marketplace/review-service.ts` |
| C13 | Reminders for tasks and payments, and booking notices | Notices | `system/daily-rules.ts` |
| C14 | Cancel with a refund by tier | My bookings | `pricing/refund-strategy.ts` |
| C15 | Complaint | Complaints | `communication/complaint-service.ts` |

## Vendor

| # | Requirement | Screen | Service |
| --- | --- | --- | --- |
| V1 | Register, wait for approval, sign in | Create an account | `auth/registration-service.ts` |
| V2 | Profile and services with prices and images | Profile, Services | `vendor/` |
| V3 | Price per guest, hour or event, with peak surcharge | Services, Pricing | `pricing/` |
| V4 | Calendar and blocked dates | Calendar | `vendor/vendor-profile-service.ts` |
| V5 | Quotation with lines, tax and discount; decline | Bookings | `booking/vendor-booking-service.ts` |
| V6 | Booking details, event and payment schedule | Bookings | `booking/vendor-booking-service.ts` |
| V7 | Cancellation tiers | Pricing | `vendor/vendor-profile-service.ts` |
| V8 | Messages | Bookings | `communication/message-service.ts` |
| V9 | Earnings and completed bookings | Earnings | `booking/vendor-booking-service.ts` |

## Planner

| # | Requirement | Screen | Service |
| --- | --- | --- | --- |
| P1 | Assigned weddings and upcoming events | Weddings | `planner/planner-service.ts` |
| P2 | Couple's wishes, budget, guests and plan | Wedding: Overview | `planner/planner-service.ts` |
| P3 | Create and update the schedule and tasks; assign tasks | Wedding: Events, Tasks | `wedding/` |
| P4 | Event status | Wedding: Events | `wedding/event-service.ts` |
| P5 | Suggest vendors by budget and date | Wedding: Find vendors | `planner/planner-service.ts` |
| P6 | Notes for the couple and vendors | Wedding: Notes | `planner/planner-service.ts` |
| P7 | Clashes of place, time and vendor | Schedule, Weddings | `planner/planner-service.ts` (`findClashes`) |

## Admin

| # | Requirement | Screen | Service |
| --- | --- | --- | --- |
| A1 | Totals and revenue | Dashboard | `admin/report-service.ts` |
| A2 | Approve or reject vendors | Vendors | `admin/account-admin-service.ts` |
| A3 | View, update, suspend and remove accounts | Accounts | `admin/account-admin-service.ts` |
| A4 | Add, hide and delete categories; hide or show a listing | Categories | `admin/category-service.ts` |
| A5 | Weddings and bookings with filters | Weddings and bookings | `admin/report-service.ts` |
| A6 | Complaints: Open, In Review, Resolved | Complaints | `communication/complaint-service.ts` |
| A7 | Revenue by category, top vendors, trends | Reports | `admin/report-service.ts` |
| A8 | Audit log of approvals, suspensions and rule changes | Audit log | `events/subscribers.ts` (`recordAudit`, `recordRuleChanges`) |

## Technical rules

| Rule | Where |
| --- | --- |
| Screens never touch storage | `tests/architecture.test.mts` |
| Async services with a small delay | `src/composition/with-delay.ts` |
| Clear errors: invalid, not allowed, not found, conflict | `src/lib/errors.ts` |
| Demo clock | `src/services/system/clock.ts` |
| Tabs update each other | `src/hooks/use-live-data.ts` |
| No double booking of a vendor | `isVendorTaken` in `src/domain/booking.ts` |
| A task waits for its dependencies | `getTaskStatus` in `src/domain/wedding.ts` |
| Price = base + extras + surcharge − discount + tax | `src/services/pricing/price-calculator.ts` |

## Seed files

Every file named in section 7 of the brief is in `src/data`, with the same name. We added `bundles.json`, `categories.json`, `credentials.json`, `messages.json` and `notes.json`.

## Where we differ from the suggested pattern list

- **Template Method is left out.** All vendor types follow the same booking flow. The only differences are prices and refunds, and Strategy covers those.
- **Event types are data.** The brief asks for a new class and one registry entry. Event templates differ only in their tasks, so one entry in `task_templates.json` is enough. A new pricing type is still one class and one registry entry.
- **Quotations, payments, vendor approval and complaints use a transition table**, not State classes. Their states only say what comes next. Bookings use State.
- **Composite covers bundles only.** Events and tasks are not nested deeper than one level.
- **Decorator and Adapter are added** for price lines and browser storage.

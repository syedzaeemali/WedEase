# Vendor Portal tests

Environment: Windows 10, Node.js 26, Next.js 16.5.3, 29 December 2026. Automated tests run with `npm test`. "Browser" means the full page was used in the local app.

| Test | Expected | Actual | How |
| --- | --- | --- | --- |
| Save a valid profile | New values are shown and saved | Pass | Automated, browser |
| Empty name, wrong email or phone | Blocked with a message | Pass | Automated |
| Profile save with a changed ID or status | Both keep their old value | Pass | Automated |
| Add, edit and delete a service | Only that service changes | Pass | Automated; add and edit in browser |
| Duplicate name, zero or decimal price | Blocked | Pass | Automated |
| Delete a service with packages or open bookings | Blocked with a reason | Pass | Automated, browser |
| Add, edit and delete a package | Linked to the vendor's own service | Pass | Automated; add in browser |
| Package for another vendor's service | Blocked | Pass | Automated |
| Accept a pending booking | Confirmed, and the couple sees it | Pass | Automated, browser |
| Reject without a reason | Blocked | Pass | Automated |
| Reject with a reason | Couple sees the reason | Pass | Automated, browser |
| Complete before the event date | Blocked | Pass | Automated, browser |
| All 40 party, status and action combinations | Only the 6 documented ones are allowed | Pass | Automated |
| Second confirmed booking for the same service and date | Blocked | Pass | Automated |
| Vendor opens or changes another vendor's record | Blocked | Pass | Automated |
| Package edited after booking | Booking price stays the same | Pass | Automated |
| Vendor pages at 375 px width | No sideways scrolling | Pass | Browser |

## Known limits

- Data is saved in one browser only.
- The browser checks were run in Chromium-based browsers. Firefox and Safari were not tested.
- No screen reader test was done.

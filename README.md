# WedEase

WedEase is a wedding planning web app with four portals: Couple, Vendor, Planner and Admin. It is built with Next.js App Router, React, TypeScript and Tailwind CSS.

This is a frontend-only prototype. There is no server or database: records are saved in the browser.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The home page opens the sign-in page.

## Demo accounts

These accounts are only for the local demo. Every account uses the password `WedEase-demo-1`.

| Role | Email | What it shows |
| --- | --- | --- |
| Couple | `couple-ayesha@wedease.example` | Sample wedding, bookings and tasks |
| Couple | `couple-hina@wedease.example` | Empty wedding plan (empty states) |
| Vendor | `wildflower@wedease.example` | Services, packages and booking requests |
| Vendor | `noor@wedease.example` | A second vendor, to show data isolation |
| Planner | `planner-sana@wedease.example` | One client with events and tasks |
| Planner | `planner-bilal@wedease.example` | No clients (empty states) |
| Admin | `admin@wedease.example` | Users, vendors, reports and audit log |

The session belongs to one browser tab, so you can sign in as a couple in one tab and as a vendor in another. **Reset demo data** on the sign-in page restores the sample records.

## Demo flow

1. Sign in as the couple, open **Vendors**, choose Wildflower Event Decor and send a booking request.
2. In a second tab, sign in as the vendor, open **Bookings** and accept the request.
3. The couple's **My Bookings** page shows the new status without a refresh.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Documentation

- [Architecture overview](docs/architecture.md)
- Portals: [Couple](docs/architecture/couple-architecture.md), [Vendor](docs/architecture/vendor-architecture.md), [Planner, Admin and authentication](docs/architecture/planner-admin-auth-architecture.md)
- [SOLID principles](docs/architecture/solid-principles.md) and [design patterns](docs/architecture/design-patterns.md)
- [Design system](docs/architecture/design-system.md)
- [Shared contracts and booking flow](docs/integration/vendor-integration.md)
- [Vendor tests](docs/testing/vendor-testing.md) and [project tests](docs/testing/project-testing.md)
- [File ownership and how to push](docs/team/file-ownership.md)

## Limits

- Data stays in one browser. It does not sync to other browsers or devices.
- Sign-in runs in the browser, so it demonstrates roles but does not protect real data.
- WedEase does not take payments or send email, SMS or push notifications.

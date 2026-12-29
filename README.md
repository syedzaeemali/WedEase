# WedEase

WedEase is a frontend-only wedding planning workspace built with Next.js App Router, React, TypeScript, and Tailwind CSS.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`; the home route redirects to `/couple`.

## Data and scope

The app starts from [JSON seed data](src/data/couple/initial-workspace.json) and saves changes in browser localStorage. No external database is used. Saved data is local to one browser and does not sync between devices.

The Couple Portal supports wedding profile editing, event management, guest/RSVP management, event attendance, seating validation, meal preferences, and confirmed catering counts. It also includes seeded discounted package selection and local vendor complaint filing. Package selection is a saved preference, not a booking; complaint filing is saved locally with an Open status and is not yet connected to the Admin portal. Vendor search, quotations, bookings, payments, and documents remain team integration work.

The Vendor Portal at `/vendor` supports business profile editing and adding, editing, hiding, and deleting priced services. It starts from [vendor seed data](src/data/vendor/initial-workspace.json). Vendor services are not yet shown in the Couple Portal, and booking requests are a placeholder.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm test
```

See [docs/architecture.md](docs/architecture.md) for architecture boundaries, pattern/SOLID evidence, and limitations.

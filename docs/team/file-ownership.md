# File ownership and how to push

Every changed file belongs to exactly one list below. The split of shared files is a suggestion, so agree it together before you push.

| Member | Own feature | Shared parts |
| --- | --- | --- |
| Aiman | Vendor Portal, booking contract, marketplace data | Collection repositories, test helpers, README, architecture, SOLID and pattern notes |
| Zaeem | Couple Portal, pricing strategies | UI components, colours, `src/lib`, `src/hooks` |
| Aqib | Authentication, Planner, Admin | Composition root, root layout and home page, Next.js config |

## Before you start

- Use one shared branch: `feature/complete-wedease`.
- The portals import each other's contracts, so the project builds only when **all three** commits are on the branch. Open the pull request after the third one.
- The complete code is on Aiman's computer. Aiman shares a copy of the project folder without `node_modules`, `.next` and `.git`.
- Read your files before you commit them. You must be able to explain them.

## Step 1: Aiman

```powershell
git switch feature/complete-wedease
git add -A -- src/app/vendor src/features/vendor src/features/booking src/services/vendor src/services/booking src/repositories/shared src/repositories/vendor src/data/marketplace src/data/vendor tests/helpers.mts tests/collection-repository.test.mts tests/vendor-services.test.mts tests/vendor-workspace-service.test.mts tests/booking-workflow.test.mts docs/architecture.md docs/architecture/vendor-architecture.md docs/architecture/solid-principles.md docs/architecture/design-patterns.md docs/integration docs/testing/vendor-testing.md "docs/screenshots/vendor-*.png" docs/team README.md
git commit -m "feat(vendor): complete vendor portal and booking contract"
git push -u origin feature/complete-wedease
```

## Step 2: Zaeem

Run the first two commands in your own clone, then copy the shared project folder over it.

```powershell
git fetch origin
git switch feature/complete-wedease
```

```powershell
git rm src/features/couple/couple-portal.tsx src/features/couple/vendor-model.ts src/data/couple/vendors.json src/repositories/couple/seed-vendor-catalog-repository.ts src/features/couple/engagement-model.ts src/features/couple/components/vendor-services-manager.tsx src/services/couple/couple-engagement-service.ts src/repositories/couple/local-storage-engagement-repository.ts src/data/couple/packages.json src/data/couple/initial-engagement.json tests/couple-engagement-service.test.mts
git add -A -- src/app/couple src/app/globals.css src/features/couple src/services/couple src/repositories/couple src/data/couple src/components src/hooks src/lib tests/couple-planning-service.test.mts docs/architecture/couple-architecture.md docs/architecture/design-system.md "docs/screenshots/couple-*.png"
git commit -m "feat(couple): connect vendor browsing and bookings"
git push
```

`git rm` is needed because copying a folder does not remove old files.

## Step 3: Aqib

Run the first two commands in your own clone, then copy the shared project folder over it.

```powershell
git fetch origin
git switch feature/complete-wedease
```

```powershell
git add -A -- src/app/login src/app/planner src/app/admin src/app/layout.tsx src/app/page.tsx src/features/auth src/features/planner src/features/admin src/services/auth src/services/planner src/services/admin src/repositories/auth src/data/auth src/data/planner src/composition next.config.ts tests/auth.test.mts tests/planner-services.test.mts tests/admin-services.test.mts docs/architecture/planner-admin-auth-architecture.md docs/testing/project-testing.md "docs/screenshots/auth-*.png" "docs/screenshots/planner-*.png" "docs/screenshots/admin-*.png"
git commit -m "feat(auth): add authentication, planner and admin portals"
git push
```

## After step 3

Everyone runs `git pull`, `npm install`, `npm test` and `npm run build`. Then open one pull request from `feature/complete-wedease` into `feature/couple-portal`.

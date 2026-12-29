# File ownership and how to push

Every changed file belongs to exactly one list below. The split of shared files is a suggestion, so agree it together before you push.

| Member | Own feature | Shared parts |
| --- | --- | --- |
| Aiman | Vendor Portal, booking contract, marketplace data | Collection repositories, test helpers, README, architecture, SOLID and pattern notes |
| Zaeem | Couple Portal, pricing strategies | UI components, colours, `src/lib`, `src/hooks` |
| Aqib | Authentication, Planner, Admin | Composition root, root layout and home page, Next.js config |

## Before you start

| Member | Branch |
| --- | --- |
| Aiman | `feature/vendor-portal` |
| Zaeem | `feature/couple-portal` (default branch) |
| Aqib | `feature/planner-admin-auth` (new) |

- The portals import each other's contracts, so the project builds only when all three parts are together. Work in this order: Aiman, Zaeem, Aqib.
- The complete code is on Aiman's computer. Aiman shares a copy of the project folder without `node_modules`, `.next` and `.git`.
- Read your files before you commit them. You must be able to explain them.

## Step 1: Aiman (done)

The Vendor Portal, booking contract and shared documents are on `feature/vendor-portal`.

## Step 2: Zaeem

Run these commands in your own clone. The merge brings in Aiman's part.

```powershell
git fetch origin
git switch feature/couple-portal
git pull
git merge origin/feature/vendor-portal
```

Copy the shared project folder over your clone. Then run:

```powershell
git rm src/features/couple/couple-portal.tsx src/features/couple/vendor-model.ts src/data/couple/vendors.json src/repositories/couple/seed-vendor-catalog-repository.ts src/features/couple/engagement-model.ts src/features/couple/components/vendor-services-manager.tsx src/services/couple/couple-engagement-service.ts src/repositories/couple/local-storage-engagement-repository.ts src/data/couple/packages.json src/data/couple/initial-engagement.json tests/couple-engagement-service.test.mts
git add -A -- src/app/couple src/app/globals.css src/features/couple src/services/couple src/repositories/couple src/data/couple src/components src/hooks src/lib tests/couple-planning-service.test.mts docs/architecture/couple-architecture.md docs/architecture/design-system.md "docs/screenshots/couple-*.png"
git commit -m "feat(couple): connect vendor browsing and bookings"
git push
```

`git rm` is needed because copying a folder does not remove old files.

Until step 3 is merged, this branch does not build. A failed build should not replace the website: Vercel normally keeps the last working version online.

## Step 3: Aqib

Run these commands in your own clone after Zaeem has pushed.

```powershell
git fetch origin
git switch -c feature/planner-admin-auth origin/feature/couple-portal
```

Copy the shared project folder over your clone. Then run:

```powershell
git add -A -- src/app/login src/app/planner src/app/admin src/app/layout.tsx src/app/page.tsx src/features/auth src/features/planner src/features/admin src/services/auth src/services/planner src/services/admin src/repositories/auth src/data/auth src/data/planner src/composition next.config.ts tests/auth.test.mts tests/planner-services.test.mts tests/admin-services.test.mts docs/architecture/planner-admin-auth-architecture.md docs/testing/project-testing.md "docs/screenshots/auth-*.png" "docs/screenshots/planner-*.png" "docs/screenshots/admin-*.png"
git commit -m "feat(auth): add authentication, planner and admin portals"
git push -u origin feature/planner-admin-auth
```

## After step 3

1. Aqib runs `npm install`, `npm test` and `npm run build`.
2. Aqib opens a pull request from `feature/planner-admin-auth` into `feature/couple-portal`.
3. After the merge, everyone runs `git pull`. The website updates if Vercel uses `feature/couple-portal` as its production branch.

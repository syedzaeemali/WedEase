# Who pushes what, branch by branch

The work has two rounds.

- **Round 1, shared core:** rules, services, storage and shared components that several portals use. Each member pushes their own files to the branch `develop`.
- **Round 2, portals:** each member has one branch with only their own screens. These branches do not depend on each other. Each one builds alone, and they can be merged in any order.

| Member | Round 1 file (to `develop`) | Round 2 file | Round 2 branch |
| --- | --- | --- | --- |
| Zaeem | `zaeem-1-core.zip` | `zaeem-2-couple-portal.zip` | `zaeem/couple-portal` |
| Aiman | `aiman-1-core.zip` | `aiman-2-vendor-portal.zip` | `aiman/vendor-portal` |
| Aqib | `aqib-1-core.zip` | `aqib-2-planner-admin.zip` | `aqib/planner-admin` |

| Member | Core | Portal |
| --- | --- | --- |
| Zaeem | Shared UI, hooks, helpers, weddings, events, guests, tasks, budget, messages, complaints | Couple |
| Aiman | Bookings, quotations, payments, prices, bundles, vendor services, README and docs | Vendor |
| Aqib | Sign-in, registration, planner and admin services, event bus, clock, storage, composition | Planner and Admin |

Read your files before you commit them. You must be able to explain them in the test.

The commands are for PowerShell. They expect the zip files in your Downloads folder. Run them inside your clone.

## Before round 1: everyone

```powershell
git clone https://github.com/syedzaeemali/WedEase.git WedEase-new
cd WedEase-new
git config user.name
git config user.email
```

The email must be one that your GitHub account knows, or your commits will not count as yours.

## Round 1: shared core

**Zaeem goes first**, because he creates `develop` and removes the old code.

```powershell
git switch -c develop origin/feature/couple-portal
git rm -r -q src tests docs
tar -xf "$HOME\Downloads\zaeem-1-core.zip"
git add -A
git commit -m "feat(core): add shared UI, wedding, task, budget and message services"
git push -u origin develop
```

**Aiman and Aqib**, in any order after that.

Aiman:

```powershell
git fetch origin
git switch develop
git pull
tar -xf "$HOME\Downloads\aiman-1-core.zip"
git add -A
git commit -m "feat(core): add booking, pricing and vendor services"
git pull --rebase
git push
```

Aqib:

```powershell
git fetch origin
git switch develop
git pull
tar -xf "$HOME\Downloads\aqib-1-core.zip"
git add -A
git commit -m "feat(core): add sign-in, storage, events, planner and admin services"
git pull --rebase
git push
```

`develop` does not build until all three parts are in. When they are, one person checks it:

```powershell
git pull
npm install
npm test
npm run build
```

## Round 2: one portal branch each

Everyone can do this at the same time.

Zaeem:

```powershell
git switch develop
git pull
git switch -c zaeem/couple-portal
tar -xf "$HOME\Downloads\zaeem-2-couple-portal.zip"
git add -A
git commit -m "feat(couple): add couple portal"
git push -u origin zaeem/couple-portal
```

Aiman:

```powershell
git switch develop
git pull
git switch -c aiman/vendor-portal
tar -xf "$HOME\Downloads\aiman-2-vendor-portal.zip"
git add -A
git commit -m "feat(vendor): add vendor portal"
git push -u origin aiman/vendor-portal
```

Aqib:

```powershell
git switch develop
git pull
git switch -c aqib/planner-admin
tar -xf "$HOME\Downloads\aqib-2-planner-admin.zip"
git add -A
git commit -m "feat(planner,admin): add planner and admin portals"
git push -u origin aqib/planner-admin
```

On a portal branch you can run `npm install` and `npm run dev` and test your own portal. Signing in to a portal from another branch shows a "not found" page until it is merged.

## Integrate

1. On GitHub, open a pull request from each portal branch. Set the **base** to `develop`, not the default branch.
2. Merge all three in any order. Use **Create a merge commit**, not squash, so every member's commits stay in the history.
3. One person runs the four checking commands above on `develop`, then opens the app with `npm run dev`.
4. Open one last pull request from `develop` into `feature/couple-portal` and merge it the same way.

## Put it on Vercel

Do this after step 4 above. Zaeem does it, because the repository is on his account.

1. Sign in at [vercel.com](https://vercel.com) with GitHub.
2. Choose **Add New**, then **Project**, and import `WedEase`.
3. Keep the detected settings: framework **Next.js**, root folder `./`. No environment variables are needed.
4. Press **Deploy**.
5. Open **Settings**, **Environments**, **Production**, **Branch Tracking** and check that the branch is `feature/couple-portal`.

If the project is already on Vercel, skip steps 2 to 4. The last merge deploys it.

After that, a merge into the production branch updates the live site. Pushes to other branches get their own preview link.

On the free Hobby plan, a **private** repository deploys only commits made by the Vercel account owner. If a deployment is blocked for that reason, make the repository public or let Zaeem merge the last pull request.

Each visitor's data stays in their own browser. To show two portals updating each other, open both in tabs of the same browser.

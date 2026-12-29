# Design system

Owner: Zaeem. All four portals use these parts, so agree changes with the team first.

## Tokens

Defined in the `@theme` block of `src/app/globals.css` and used as Tailwind classes.

| Token | Value | Use |
| --- | --- | --- |
| `brand` | `#51265f` | Headings, main buttons, sidebar |
| `brand-hover` | `#673178` | Main button hover |
| `brand-accent` | `#8951a3` | Links, icons, selected borders |
| `brand-soft` | `#f3e7f8` | Selected and highlighted areas |
| `surface` | `#faf8fc` | Page background and quiet boxes |
| `line` | `#e9ddef` | Borders |
| `ink` | `#30243a` | Body text |

Some older couple components still use the same colours as hex values. Use the tokens in new code.

## Conventions

- Font: Geist Sans, with a serif font for the logo and welcome titles.
- Cards use `rounded-2xl` and `p-5`; controls use `rounded-xl`.
- Pages are one column on phones. Grids start at the `sm`, `md`, `lg` or `xl` breakpoints, and the sidebar becomes a menu below `md`.
- Every control has a visible label, keyboard focus is outlined, and status is shown with words as well as colour.

## Components in `src/components/ui`

| Component | Use |
| --- | --- |
| `PortalShell` | Sidebar, mobile menu, page title, user name and sign out |
| `Panel`, `MetricCard` | Page sections and dashboard figures |
| `Button`, `buttonClass` | `primary`, `secondary` and `danger` buttons; `buttonClass` styles links |
| `Field`, `inputClass` | A label with its input and optional hint |
| `Badge` | Status text: `neutral`, `good`, `warning`, `bad`, `info` |
| `Messages`, `EmptyState`, `LoadingState` | Feedback |

These components receive plain props and contain no couple, vendor, planner or admin rules.

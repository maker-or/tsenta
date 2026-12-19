# tsenta — agent instructions

## What this project is

`tsenta` is a **visual exploration project**. It is not a product backend, not
an API, and not an auth system. Its purpose is one screen: replicate the
reference layout (user-supplied image) one to one, nothing more.

- App shell: Fluid Functionalism `Sidebar` + `SidebarInset`, no topbar.
- Home screen (`src/routes/index.tsx`): only what the reference image shows —
  an empty sidebar rail with a gradient media card at its foot, a
  display-size narrative with colored figures over a placeholder surface
  card, and a "Top matches" rail with a yellow-dot 25 badge. Do not add
  sections, controls, or copy beyond the reference without being asked.

## The one rule: Fluid Functionalism is the only UI library

**Every UI component in this project comes from Fluid Functionalism**
(https://www.fluidfunctionalism.com, Base UI flavor). Nothing else.

- Do not hand-roll buttons, inputs, selects, dialogs, menus, sidebars, tabs,
  switches, sliders, checkboxes, tables, cards, badges, tooltips, or other
  interactive UI. Install the Fluid Functionalism component instead.
- Do not install stock shadcn/ui components, Radix wrappers, MUI, Chakra,
  Ant Design, Heroicons-only UI kits, or any other component library for UI.
  The Fluid versions in `src/components/ui/` replace stock shadcn files of the
  same name — never restore the stock versions.
- Layout primitives from Tailwind (`div`, `section`, flex/grid, spacing) are
  fine. The moment something is interactive or a recognizable component
  (button, field, menu, popup, row with hover), it must be a Fluid component
  from `src/components/ui/`, or a Fluid `lib/`/`hooks/` helper.
- Icons come through Fluid's icon slots (`useIcons()` from `@/lib/icon-context`,
  set in `FluidProvider`). Do not import icon components directly in feature
  code when a slot exists; use the named slot (e.g. `icons.check`).

### Installing components

The `@fluid` namespace is registered in `components.json`. Install with:

```bash
npx shadcn@latest add @fluid/base/<name> --overwrite   # Base UI flavor
npx shadcn@latest add @fluid/<name> --overwrite        # single-flavor components
```

- Always pass `--overwrite` in non-interactive shells, otherwise the CLI
  prompts per existing file and exits before writing anything.
- Always prefer the `base/` flavor (`@fluid/base/...`): this project is Base
  UI, not Radix.
- The full setup (every component + systems) is:

```bash
npx shadcn@latest add https://www.fluidfunctionalism.com/r/setup/pill-fluid-light.json --overwrite
```

- Docs per component: `https://www.fluidfunctionalism.com/docs/<name>.md`
- Skill with the craft behind the components:
  `npx skills add mickadesign/fluid-functionalism` — already installed at
  `.agents/skills/fluid-functionalism`; load it before building UI here.
- Generated Fluid code (`components/ui/`, `lib/`, `hooks/`, `sidebar-app/`,
  `dialog-sidebar/`, `fluid-root.tsx`) is excluded from Biome in
  `biome.json`: reinstall/overwrite it, don't reformat or hand-patch it.
  Three tiny re-export shims at `src/components/{badge,file-thumbnail,
  fluid-hover-highlight}.tsx` bridge path mismatches between what the
  registry installs and what components import (`@/components/...` vs
  `@/components/ui/...`); the implementations live in `ui/`.

After installing, check the component's docs page for props before using it —
Fluid props differ from stock shadcn (e.g. `Button` takes `leadingIcon`,
`trailingIcon`, `loading`, `shortcut`; menus use `render` from Base UI).

## Design settings (pinned — do not change casually)

Set once in `src/components/fluid-root.tsx` / `src/components/providers.tsx`
and on `<html>` in `src/routes/__root.tsx`. Change a value there and every
component follows.

| Setting | Value |
| --- | --- |
| Flavor | Base UI (`@base-ui/react`) |
| Theme | Light by default; `D` flips light/dark (`src/components/theme-provider.tsx`) |
| Accent | `--fluid-accent: #535151` on `<html>` (focus rings, switch track, selection, every accented detail) |
| Shape / corners | `pill` (via `FluidProvider shape="pill"`) |
| Size step | `default` (36px controls; compact is 28px) |
| Icons | Fluid Functionalism icons (`icons={fluidIcons}`) |
| Font | Allo only (`allo-font` npm package, imported in `src/styles.css`): variable `wght` 100–900 + `opsz` 9–32 + `ROND`, so labels change weight without changing width. `--font-sans` and `--font-mono` are both `"Allo"` — do not add another font. Per user decision the weight tokens in `src/lib/font-weight.ts` sit heavier and rounder than registry defaults (normal 560 / semibold 720 / bold 880, all `ROND` 100) — a Fluid `--overwrite` reinstall reverts them, so reapply |
| Surfaces | The library's own ladder, nothing ad-hoc: page = `surface-1` (body in `styles.css`), sunken = `surface-2`, raised = `surface-3`–`8` paired with `shadow-surface-N`. Popups get their level from `Elevated`/substrate context (offset 2 popover/select, 4 dialog) via `SurfaceProvider` — never hard-code grays, whites, or shadows for a container |
| Motion | Fluid hover + springs from `motion`; reduced motion follows the OS |

If you change the accent, change it in exactly one place:
`style={{ "--fluid-accent": "#535151" }}` on `<html>` in
`src/routes/__root.tsx`.

## Project shape

This is a TanStack Start (Vite + React 19, SSR, file routing) app — **not**
Next.js. Fluid Functionalism's setup was installed into this app with the
existing-app path above, adapted to TanStack: `FluidRoot` wraps the root
layout's children inside the theme provider, the `allo-font` package is
imported at the top of `src/styles.css` (Allo is the only font), and there
is no `next-themes` dependency
(`src/components/theme-provider.tsx` provides the same class strategy + `D`
hotkey).

- `src/components/ui/` — every Fluid Functionalism component (do not edit
  stock-style; regenerate/reinstall from `@fluid` instead of hand-patching,
  unless fixing a local integration bug).
- `src/components/fluid-root.tsx` — generated settings wrapper. Keep it.
- `src/components/providers.tsx` — theme provider + `FluidRoot`.
- `src/lib/`, `src/hooks/` — shared Fluid systems (shape, size, icons,
  surfaces, springs, fluid hover).
- `src/routes/__root.tsx` — root layout: `<html style="--fluid-accent">`,
  providers, `HeadContent`/`Scripts`.
- `src/routes/index.tsx` — the reference layout and nothing else (see
  "What this project is").
- `src/styles.css` — Tailwind v4 CSS-first theme. The shadcn CLI maintains
  the token blocks (`:root`, `.dark`, `@theme`); the Allo import, the
  `--font-sans`/`--font-mono` definitions (both `"Allo"`), and base layer
  live here too.

Aliases: `@/*` and `#/*` both map to `src/*` (`tsconfig.json` +
`vite.config.ts` `tsconfigPaths`).

## Workflow

```bash
bun install
bun --bun run dev        # vite dev --port 3000
bun --bun run build      # production build (Nitro output in .output/)
bun --bun run check      # biome check
```

- Package manager is **bun** (`bun.lock`). Don't add `package-lock.json`.
- There are no tests and no backend. Verify changes with a production build
  and by running the dev server and looking at the page.
- No TanStack devtools overlay: it was removed on purpose (visual
  exploration should show only Fluid UI). Don't re-add devtools UI.

## Changelog feed

Upstream changes and migration steps:
https://www.fluidfunctionalism.com/changelog.md — when updating Fluid
components, read the relevant entry first.

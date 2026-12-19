# tsenta — instructions for Claude

Read `AGENTS.md` first. It is the source of truth for this repo. Short version:

1. **This is a visual exploration project**: one screen (`src/routes/index.tsx`)
   replicating the user's reference image one to one inside a Fluid
   Functionalism shell (sidebar + inset, nothing else). No backend, API,
   auth, or database, and no extra sections without being asked.
2. **Every UI component comes from Fluid Functionalism** (Base UI flavor,
   https://www.fluidfunctionalism.com). Do not hand-roll interactive UI and
   do not install any other component library (stock shadcn, Radix wrappers,
   MUI, Chakra, etc.). Components live in `src/components/ui/`; install more
   with `npx shadcn@latest add @fluid/base/<name> --overwrite`.
   Icons only through Fluid icon slots (`useIcons()` from `@/lib/icon-context`).
3. **Pinned design settings** (set in `src/components/fluid-root.tsx`,
   `src/components/providers.tsx`, and on `<html>` in `src/routes/__root.tsx`):
   light theme by default (`D` flips light/dark), accent `#535151`
   (`--fluid-accent`), pill corners, default size step, Fluid icons, and
   Allo as the only font (`allo-font` package in `src/styles.css`).
   Change values only there.
4. **Stack**: TanStack Start + Vite + React 19 + Tailwind v4 + Biome, bun as
   package manager (`bun --bun run dev`, port 3000). Not Next.js — no
   `next-themes`, no `next/font`; `src/components/theme-provider.tsx` covers
   theming and the `allo-font` CSS import in `styles.css` loads the font.
5. Tailwind layout utilities are fine; anything interactive or component-like
   must be a Fluid component. Verify with `bun --bun run build` and the dev
   server. No tests exist.
6. Don't re-add the TanStack devtools overlay — it was removed so the page
   shows only Fluid UI.

Full details, install commands, file map, and workflow: `AGENTS.md`.

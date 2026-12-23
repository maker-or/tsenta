# tsenta — instructions for Claude

Read `AGENTS.md` first. It is the source of truth for this repo. Short version:

1. **This is becoming a real product**: a chat-first career agent on the
   Tsenta API, built from an earlier visual exploration whose design stays.
   Backend is Convex (`convex/`). Tsenta tokens are always encrypted at rest and
   never reach the browser. Applying always checks the user's
   recorded approval on the server. No extra sections without being asked.
2. **Every UI component comes from Fluid Functionalism** (Base UI flavor,
   https://www.fluidfunctionalism.com). Do not hand-roll interactive UI and
   do not install any other component library (stock shadcn, Radix wrappers,
   MUI, Chakra, etc.). Components live in `src/components/ui/`; install more
   with `npx shadcn@latest add @fluid/base/<name> --overwrite`.
   Icons only through Fluid icon slots (`useIcons()` from `@/lib/icon-context`),
   drawn with Keyline duotone (`src/lib/icons-keyline.tsx`).
3. **Pinned design settings** (set in `src/components/fluid-root.tsx`,
   `src/components/providers.tsx`, and on `<html>` in `src/routes/__root.tsx`):
   light theme by default (`D` flips light/dark), accent `#535151`
   (`--fluid-accent`), pill corners, default size step, Keyline duotone icons, and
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

7. **The app is not on the real Tsenta.** `TSENTA_MODE=sandbox`: jobs, applications
   and coins come from our own stand-in, and only sign-in is real. Never switch to
   `live` or call Tsenta's API yourself unless the user says so for that occasion:
   real applications reach real employers and are limited. See "Read this first" and
   "Switching to the real Tsenta" in `AGENTS.md`.

Full details, install commands, file map, and workflow: `AGENTS.md`.

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->

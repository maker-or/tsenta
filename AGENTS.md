# tsenta — agent instructions

## What this project is

`tsenta` started as a visual exploration and is now becoming a real product: a
chat-first career agent on the Tsenta API. The visual design is the direction
to keep. The backend is Convex. The chat agent runs in `agent/` and its
interface is at `/agent`. Its empty state is a placeholder: the user will
describe the real one, so don't design it unasked.

- App shell: Fluid Functionalism `Sidebar` + `SidebarInset`, no topbar.
- Home screen (`src/routes/_app/index.tsx`): monthly summary, composer, top matches, and
  applications, on real Tsenta data. Keep the summary's timed shimmer. Do not
  add sections, controls, or copy without being asked.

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
| Font | Allo only (`allo-font` npm package, imported in `src/styles.css`): variable `wght` 100–900 + `opsz` 9–32 + `ROND`, so labels change weight without changing width. `--font-sans` and `--font-mono` are both `"Allo"` — do not add another font. Per user decision the weight tokens in `src/lib/font-weight.ts` sit heavier and rounder than registry defaults (normal 560 / semibold 720 / bold 880, all `ROND` 100) — a Fluid `--overwrite` reinstall reverts them, so reapply (the `.typeset` weights in `src/styles.css` match them too) |
| Surfaces | The library's own ladder, nothing ad-hoc: page = `surface-1` (body in `styles.css`), sunken = `surface-2`, raised = `surface-3`–`8` paired with `shadow-surface-N`. Popups get their level from `Elevated`/substrate context (offset 2 popover/select, 4 dialog) via `SurfaceProvider` — never hard-code grays, whites, or shadows for a container |
| Motion | Fluid hover + springs from `motion`; reduced motion follows the OS |

If you change the accent, change it in exactly one place:
`style={{ "--fluid-accent": "#535151" }}` on `<html>` in
`src/routes/__root.tsx`.

## Backend: Convex + Tsenta

Tsenta (https://tsenta.com/agents.md) is the source of truth for jobs,
applications, and the coin balance. Convex holds sign-in, encrypted
credentials, and later the agent's conversations. Do not copy Tsenta data into
Convex tables without a reason to.

- `convex/auth.ts` — sign-in with Tsenta's emailed 6-digit code, sessions,
  `requireUser`. Every public function takes `sessionToken` and checks it.
- `convex/lib/tsenta.ts` — the only file that calls Tsenta. Refreshes the
  hourly access token. Its `ReadTool` list is read-only on purpose.
- `convex/lib/crypto.ts` — AES-256-GCM. Tsenta access token, refresh token, and
  client id are always stored encrypted; the browser never receives them.
  Session tokens are stored as SHA-256 hashes.
- `convex/dashboard.ts` — live reads for the dashboard, one result per section
  so one failure doesn't blank the page.
- `src/components/session.tsx`, `sign-in.tsx`, `dashboard-data.tsx` — the client
  side of the above.

Rules:

- Never log or return tokens, codes, or raw Tsenta responses. Log field names.
- Applications are real. Applying needs the person's recorded yes for that
  exact job, checked on the server and not only in a prompt. Until that exists,
  `APPLY_ENABLED` in `application-timeline.tsx` stays `false`.
- Never show a failed or missing number as zero.

Environment: `.env.local` holds `CONVEX_DEPLOYMENT` and `VITE_CONVEX_URL` (the
frontend's). Convex functions do not read `.env.local`; their secrets are set
with `bunx convex env set NAME` and declared in `convex/convex.config.ts`.
`TOKEN_ENCRYPTION_KEY` is one per deployment. Losing it signs everyone out.

## Agent: eve

The chat agent is an [eve](https://eve.dev) agent in `agent/`, on the AI SDK,
on `nvidia/nemotron-3.5-lightning-free` through Vercel AI Gateway. That model is
only for testing the interface: its provider may keep prompts and replies, so
switch back to `claude-haiku-5-5` before real people use it. `eveTanStack()` in
`vite.config.ts` serves it at `/eve/v1/*` with the app. Read the matching docs
in `node_modules/eve/docs/` before changing it.

- `agent/agent.ts` — model and spend limit. eve's default tools (shell, files,
  web) are off; keep them off.
- `agent/instructions.md` — how it behaves and writes.
- `agent/channels/eve.ts` — accepts only a signed-in user's session token. Don't
  add `localDev()`: it can open every user's chat.
- `agent/tools/*.ts` — one file per tool. The user always comes from the session,
  never from the model's input.
- `convex/agent.ts` — what those tools call. It needs `AGENT_SECRET`, so Tsenta
  tokens never leave Convex. Read-only: applying needs an approval recorded on
  the server first.

Server-only secrets for the agent, in `.env.local` and on Vercel:
`AI_GATEWAY_API_KEY` (`ANTHROPIC_API_KEY` for Haiku) and `AGENT_SECRET` (the same value as in Convex). Never give
them a `VITE_` prefix.

The interface:

- `src/components/agent-chat.tsx` — the conversation, on `useEveAgent` from
  `eve/react` with the session token as `auth.bearer`. Fluid's `MessageScroller`,
  `ChatMessage` and `InputMessage`; what `find_jobs` returns shows as job cards.
- `src/components/mochi-thinking.tsx` — the cloud with three dots, our own design
  in place of Fluid's `ThinkingIndicator`. It is the only sign that Mochi is
  working: tool steps are not shown, by choice. Mochi's two greens, with a dot
  trailing towards Mochi. `ChatRow` puts it beside the picture, or under the words
  when a reply has begun. Its loops are in
  `styles.css`.
- `src/components/agent-markdown.tsx` — replies, rendered by Streamdown
  (`streamdown/core`, without its own styling or controls). Tables are Fluid's
  `Table` in a `ScrollArea`, fenced code is `CodeBlock`, the rest is plain tags
  styled by `.typeset`. A single line break shows as one. Map to a Fluid component before writing markup. Images
  are never loaded, since a job posting could use one to leak the chat.
- `src/components/chat-row.tsx` — one turn in the chat: a picture, then
  16px text (set in `ChatText`). No names or times. Only the person's
  messages have a bubble: a thought bubble whose two dots lead to the face, which
  sits at the message's end, in the face's two blues. Mochi's are plain text. The
  person's long messages are clipped to three lines with "Show more". Mochi, the mascot (a tall bear
  in sunglasses), is on the left, the person on the right with the same face for
  everyone. `src/assets/mochi.svg` and `src/components/person-face.tsx` share one style: no
  background, two shades of one color (green, blue), thick wobbly lines and
  little detail. The person's face takes the text color, and
  stands in for "you've" in the home screen's summary. The lines must show on both the light and the dark page. Not
  used at the moment: `mochi-dog.svg` (set aside, same style), `mochi.png` (the
  old painted cat) and `mochi-signature.png` (the handwritten name).
- `src/components/message-actions.tsx` — the buttons under a message, in
  `ChatMessage`'s own `actions` slot: Copy on both sides, and
  Ask again on Mochi's latest reply. Eve can't rewrite a chat's history, so Ask
  again sends the last message again.
- `src/lib/mochi-greetings.ts` — Mochi speaks first in a new chat. The lines are
  placeholders. The browser sends the id of the one it showed with the first
  message, and `agent/channels/eve.ts` records that line in the history, so the
  model knows what was asked. It drops all other context a browser sends.
- `src/components/chat-scroller.tsx` — use this instead of `MessageScroller`:
  Fluid's scroll-down button scrolls away with the messages without it.
- `src/routes/_app/agent.tsx` — `/agent` is a new chat, `/agent?chat=<id>` an
  existing one.
- `src/components/agent-prompt.ts` — `useAskAgent()` opens a new chat with a
  prompt. The prompt is kept in memory, never in the URL.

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
- `src/routes/_app.tsx` — the shell with the sidebar
  (`src/components/app-sidebar.tsx`), shared by the pages in `src/routes/_app/`.
- `src/routes/_app/index.tsx` — the dashboard.
- `src/styles.css` — Tailwind v4 CSS-first theme. The shadcn CLI maintains
  the token blocks (`:root`, `.dark`, `@theme`); the Allo import, the
  `--font-sans`/`--font-mono` definitions (both `"Allo"`), and base layer
  live here too.

Aliases: `@/*` and `#/*` both map to `src/*` (`tsconfig.json` +
`vite.config.ts` `tsconfigPaths`).

## Workflow

```bash
bun install
bunx convex dev          # push functions + types, keep running
bun --bun run dev        # vite dev --port 3000, in a second terminal
bun --bun run build      # production build (Nitro output in .output/)
bun --bun run check      # biome check
```

- Package manager is **bun** (`bun.lock`). Don't add `package-lock.json`.
- There are no tests. Verify changes with a production build
  and by running the dev server and looking at the page.
- No TanStack devtools overlay: it was removed on purpose (visual
  exploration should show only Fluid UI). Don't re-add devtools UI.

## Changelog feed

Upstream changes and migration steps:
https://www.fluidfunctionalism.com/changelog.md — when updating Fluid
components, read the relevant entry first.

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

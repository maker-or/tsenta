# tsenta — agent instructions

## What this project is

`tsenta` started as a visual exploration and is now becoming a real product: a
chat-first career agent on the Tsenta API. The visual design is the direction
to keep. The backend is Convex. The chat agents run in `agents/` and its
interface is at `/agent`. Its empty state is a placeholder: the user will
describe the real one, so don't design it unasked.

- App shell: Fluid Functionalism `Sidebar` + `SidebarInset`, no topbar.
- Home screen (`src/components/home.tsx`): monthly summary, composer, top matches, and
  applications, all read through `convex/lib/tsenta.ts`. Keep the summary's timed shimmer. Do not
  add sections, controls, or copy without being asked.

## Read this first: everyone who signs in is on the real Tsenta

**Each person is on live data or on dummy data** (`mode` on `users`: `live` or
`sandbox`). Signing in always sets it to live. The menu behind the logo switches it, on
all their devices. On live data, applying reaches real employers in the person's name and
uses real applications, of which there are only about 200.

- **When you build or test, use dummy data.** Never switch someone to live, apply on live
  data, or call Tsenta's API any other way (curl, a script, an MCP server), unless the
  user says so for that occasion.
- Never present dummy data as real, or a flow that works there as proven on Tsenta.
- Don't add a second switch or fake data elsewhere. The components page is the one
  exception. It never reaches the server.
- Read the mode with `modeOf` (`convex/store.ts`), never from the browser. Whatever is
  kept about one mode (approvals, briefs, chats) says which, and doesn't show in the other.
- How the dummy data works: "The Tsenta sandbox".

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
- One exception, chosen by the user: the sign-in code field runs on `input-otp`
  (https://input-otp.rodz.dev), because Fluid has none. `ui/input-otp.tsx` draws its
  boxes like Fluid's Input.
- Icons come through Fluid's icon slots (`useIcons()` from `@/lib/icon-context`,
  set in `FluidProvider`). Do not import icon components directly in feature
  code when a slot exists; use the named slot (e.g. `icons.check`).
- Every icon is Keyline (https://keylineicons.com), always the **duotone** style
  with round corners. `src/lib/icons-keyline.tsx` maps each slot to its drawing. For
  an icon with no slot, run `bunx --bun shadcn@latest add @keyline/duotone/<name>`:
  it lands in `src/components/icons/duotone/` as our own file. Don't install
  `@keyline-icons/react`. Keep the 2px line, and use 16px or larger where you can.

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
| Icons | Keyline duotone (`icons={keylineIcons}`) |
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
  hourly access token. `tsentaFor` only reads (`ReadTool`), `saveToProfile` saves
  the person's own answers, `networkFor` looks people up and keeps drafts (it
  reaches nobody, but uses a daily allowance), and `runApproved` is the only way to
  act: it takes the id of a recorded approval, not a job.
- `convex/briefs.ts`, `convex/briefAgent.ts` — the morning brief. See
  `MORNING-BRIEF.md`. Its agent is not Mochi: it has its own instructions and its own
  tools, and those only read. It must never use up a networking lookup.
- `convex/applications.ts` — the steps of applying, and `convex/approvals.ts` —
  the yes behind each. See "Applying" below.
- `convex/sandbox.ts`, `convex/http.ts`, `convex/lib/sandbox/` — our stand-in
  for Tsenta, so building and testing never uses real applications. See below.
- `convex/lib/crypto.ts` — AES-256-GCM. Tsenta access token, refresh token, and
  client id are always stored encrypted; the browser never receives them.
  Session tokens are stored as SHA-256 hashes.
- `convex/dashboard.ts` — live reads for the dashboard, one result per section
  so one failure doesn't blank the page.
- `src/components/session.tsx`, `sign-in.tsx`, `dashboard-data.tsx` — the client
  side of the above.

### Applying

Apply → missing details → tailored resume, compared with the original → filled
form, every answer editable → the last Apply.

- Only a press of a button is a yes, never Mochi reading a message. Each press
  writes one row in `approvals` (apply, resume, submit or stop) for one job or
  application. The server uses it once, right before calling Tsenta.
- A yes is for what was on screen: the browser sends back a fingerprint (`seen`)
  of the resume or form, and the server refuses if it is different by then.
- Some employers' forms can't pause. There, approving the resume sends it, so
  the button says "Approve and send".
- Starting an application turns on Tsenta's "review before submit" and turns off
  automatic resume approval for that person. Never pass `sendWithoutReview`.
- Tsenta guesses that a new person may work in the US without sponsorship, so the
  app asks before their first application.
- `convex/lib/profileQuestions.ts`, `resumeDiff.ts` and `employerForm.ts` turn
  what Tsenta sends into questions, a comparison and a form.
- `src/components/use-applications.ts` holds the state and checks Tsenta while
  something is moving. `application-timeline.tsx` is the whole flow for one job,
  used in the dashboard's job panel; `application-review.tsx` has its reviews.
- In the chat, one application is one turn from Mochi. `chat-applications.tsx`
  decides which turn each one belongs to, and `application-steps.tsx` draws it:
  questions, the tailored resume to open and approve, then Review and Send. Steps
  are only added; a finished one greys out. While work is under way the thinking
  cloud is the only sign: Tsenta's own steps are never listed there, by choice.
- The chat asks only what Mochi can't answer, one question at a time
  (`question-steps.tsx`, on Fluid's `AskUserQuestions`, with Fluid's date picker
  for dates). Its month and year are two selects (`date-caption.tsx`), so a birthday isn't
  hundreds of presses away: pass `PICK_MONTH_AND_YEAR` to any new date picker. The whole form
  is only ever in the side panel, behind Review.
- A salary is asked in LPA when the employer says CTC (`salaryField` in
  `src/lib/inline-form.ts`), and otherwise as text with its currency (`anySalary`).
  `employerForm.ts` finds employers' text fields that really ask for a salary or
  a date, gives the person the right control, and writes the answer back as text:
  "12.5 LPA" (or 1250000 where the field is an amount) and "11 January 2027". A
  field that names its own unit, like USD, is left as it is.
- Mochi's "I'm on it" is held back until the application has really started, and
  replaced by the reason if it didn't. A press never ends in nothing: it shows a
  step, the thinking cloud, or why there is neither. "Try again" shows only when
  it could work: the server marks a final no with the `refused` error code.
- `approvals.give` refuses a second yes for something already done.
- Only a clear no from Tsenta settles a yes as `failed`. A broken answer is `unknown`,
  since it may have worked: never report that as "nothing happened".
- What they approved is compared once more right before Tsenta is asked to act
  (`check` in `runApproved`). Tsenta takes no version with an approval, so a change in
  that last moment can't be ruled out.
- A press in the chat carries the job's id as a second part of its message
  (`src/lib/apply-press.ts`). Never find the job by the words: two can be the same.

### The Tsenta sandbox

A person on dummy data has their tools run on our stand-in instead of the real Tsenta.
Whoever signed in before there was a choice stays on it until they sign in again.
Sign-in always uses the real Tsenta, because it proves who the person is and costs
nothing. Dummy jobs have ids of their own (`sandbox-…`), so neither side accepts the
other's jobs: keep it that way.

The stand-in has made-up jobs and a made-up person (Sam Rivera), the same paths,
errors and statuses as Tsenta, and Tsenta's own published input rules
(`schemas.json`). Waits are seconds, not minutes. A new person starts with 25
applications and a profile missing its address, ZIP code and preferences. Each
job shows a different path:

| Job | What happens |
| --- | --- |
| Frontend Engineer, Lanternfield | Can pause on the filled form, nothing left to answer |
| Product Engineer, Pebble & Oak | Always pauses: three required questions left |
| Design Engineer, Marlow Studio | Can't pause: approving the resume sends it |
| Full Stack Engineer, Northbay Freight | Fails on the last step and refunds |
| UI Engineer, Cinder Analytics | Refused: posting closed |
| Web Developer, City of Fernhill | Refused: Tsenta doesn't support the system |

`bunx convex run sandbox:reset` starts everyone over; add `'{"remaining": 0}'` to
test running out. What it answers to reads was checked against real replies. What
it answers to applying, approving, sending and skipping is still a guess, listed at
the top of `convex/lib/sandbox/tools.ts`: check it with one real application. It
has made-up mail, quiet applications and contacts (`convex/lib/sandbox/network.ts`),
with shapes checked against real replies. Fernway
Maps is the company where no email is found. It has no PDF, cover letter or rate
limits other than the ten networking lookups a day, and answers an option it doesn't
handle with an error instead of ignoring it.

### The second try at the home screen

`/v2` shows three versions of the home screen on the same canvas as the components page,
without the state panel. The user comes up with the versions: don't design them unasked.
Made-up data only, no sign-in, and nothing in the app links to it.

- `src/v2/version-a.tsx` and `version-b.tsx` are what goes beside the sidebar. A has
  the top three matches as cards (`match-cards.tsx`: applying or passing brings in the
  next one, so there is no Show more), then search and filters (`job-filters.tsx`) over a list of made-up jobs
  (`jobs.ts`), and no Your applications. Its composer is in a panel on the right, where an
  open job covers it. That panel is never empty: it suggests
  what the person could say first (`suggestions.ts`), without a message from Mochi. B is still the app's own `Home`. Change a version there, never in `home.tsx`: the app at `/`
  stays as it is.
- `src/v2/shell.tsx` has the sidebar and the data around them, and `/v2?screen=a`, `b` or `c`
  opens one alone.
- C (`version-c.tsx`) is close to the design Tsenta shipped, tidied up, and not in our
  design system: its own font, colors, corners and sidebar, set from its `LOOK` without
  changing a component. Only an exploration for a desktop: it doesn't go to `main`.
- A has one clear action, Apply to 3. The user found it crowded with a button for everything:
  a job there has no Apply or Pass of its own (press it to open it, × passes), and the
  filters stay behind one filter icon in the search bar, and show with icons and text
  only once it is pressed.

### The components page

`/components` shows the components we put together ourselves (Top Matches, not a plain
Fluid button) on a canvas. Click one, and the panel on the right (`state-panel.tsx`)
puts it in any of its states. It needs no sign-in, and is on the live site too.

- It lives in `src/showcase/`, one file per component. Add it to one of the
  columns in `src/showcase/page.tsx` (`HOME`, `APPLYING`, `SCREENS`). **When you add or change a state in the app, update it
  there too.**
- Always render the app's real component, never a copy. `PretendBackend` stands in for
  the session, the dashboard and `api.applications`, and has no address to call.
- An entry lists its states in `topics`, and `details(values)` gives only what makes a
  difference in the state it is in: pick a topic, then a state, then its details. Never
  show an option that does nothing there. A question about pressing something names the
  buttons (`buttons`), exactly as they are written on them. Picking a
  result shows that result: the page presses the button itself (`usePress`), so nobody has
  to go through the steps first. Things that look the same are one state, with a `note` naming the others. Within
  an entry each look appears once, whatever leads to it, and a part with an entry of its
  own (Questions, Resume review) shows its problems only there.
  Long text is one switch for the whole panel (`longText`), never an option per state.
  Every state and option says what it means (`Named`, `means`), shown by its i button:
  one plain sentence for someone who has never seen the app.
  Nothing asks for a number, such as how many jobs: the page picks a good one. Application stages come from
  `applyingTopics`, which leaves out the ones that repeat another state; a new one fails the type check until it is named.
- Side panel is where applying from the home screen happens, step by step. Top Matches
  shows none of those stages there: its row only says "Applying", then leaves
  (in the Side panel entry it stays, so the list holds still).
- The chat is a whole screen, so it gets a window (iframe) of its own: give an entry
  `heights` for that. `/components?screen=chat` opens it alone, also on a phone.
  Interview practice and Referral (`brief-chats.tsx`) are screens of their own; what can
  happen in any chat is only in Chat.
- **Phones**: the sidebar is a drawer, opened from the dashboard; the chat and the tabs
  have a way back instead. A full-height screen with a text field uses
  `useKeyboardHeight`, because iOS lays the keyboard over the page. Text and Fluid
  buttons and menu rows are a step larger there: one block near the end of
  `src/styles.css` sets that, so don't size them one by one. The copy and ask again
  buttons under a message come after a long press on touch (`useLongPress` in
  `chat-row.tsx`).
- Smoke bomb (`src/showcase/smoke-bomb.tsx`) plays Mochi's costume change frame by frame. It
  is the drawing from the chat, not a copy: everything in it follows one clock, `time`, so
  don't give any part an animation of its own.
- `pretendMochi` answers instead of eve, through `AgentChat`'s `useAgent`. Typing "find
  jobs", "ask me questions" or "apply" gets that kind of reply; anything else gets a
  long one. `pretendApplying` takes an application from Apply to Sent.
- A state stays as it is until the person presses something in it. Never let one turn
  into another by itself, even where the app does.
- The panel is Fluid too. DialKit was removed; don't bring it back.
- `src/showcase/samples.ts` reads the made-up jobs in `convex/lib/sandbox/data.ts`.

### The first real application

Applying was only ever tried on dummy data, so go through this with the user:

1. Applying changes two settings on their Tsenta account: "review before submit" goes on
   and automatic resume approval goes off. They stay that way even if the job is refused.
   What they were is in `preferencesBefore` on the approval that changed them. Nothing
   puts them back yet.
2. Send one real application, to a job the user picks, with the user pressing the
   buttons. Compare each reply with the guesses listed at the top of
   `convex/lib/sandbox/tools.ts`, and correct both the app and the stand-in.
3. Real waits are minutes, not seconds, and failures have Tsenta's own wording. Check
   `refusal()` in `convex/applications.ts`, which sorts them by their words.

### Deleting the stand-in

Testing without it uses real applications. If the user still wants it gone, go in this
order, or Convex refuses the new schema:

1. Take the switch out of `src/components/logo-menu.tsx`. On every deployment, set `mode`
   to `live` on every user, and run
   `bunx convex run sandbox:reset`. It deletes every approval and mark made in the
   sandbox and prints how many. Run it again: go on only when `approvals`, `users` and
   `sandboxApplications` are all 0. Then clear `sandboxApplications` and `sandboxAccounts` in the Convex
   dashboard. Never clear `users`, `sessions`, `connections` or `approvals`.
2. In `convex/lib/tsenta.ts`, remove the `sandbox` branch in `connect`, move
   `TOOLS_PATH` there from `sandbox/access.ts`, and fix the comment at the top.
3. Move `data.ts` to `src/showcase/` first: the components page uses it.
   Delete `convex/sandbox.ts`, `convex/lib/sandbox/` and `convex/http.ts`. If
   `http.ts` has other routes by then, remove only the stand-in's.
4. In `convex/schema.ts`, remove both sandbox tables, `sandboxStatus` and `fields`,
   and leave only `live` in `tsentaMode`. Keep the `mode` fields: approvals use them.
5. Remove `resolveJsonModule` from `convex/tsconfig.json`, and these sandbox sections
   here and in `CLAUDE.md`.
6. `grep -rni sandbox convex src agent` should find only generated files. Then run
   `bunx convex dev --once`, `bunx tsc --noEmit`, `bunx tsc --noEmit -p convex` and the
   build.

Rules:

- Never log or return tokens, codes, or raw Tsenta responses. Log field names.
- Applications are real. Applying needs the person's recorded yes for that
  exact job, checked on the server and not only in a prompt.
- Never show a failed or missing number as zero.

Environment: `.env.local` holds `CONVEX_DEPLOYMENT` and `VITE_CONVEX_URL` (the
frontend's). Convex functions do not read `.env.local`; their secrets are set
with `bunx convex env set NAME` and declared in `convex/convex.config.ts`.
`TOKEN_ENCRYPTION_KEY` is one per deployment. Losing it signs everyone out.

Production: https://tsenta-nine.vercel.app, with its own Convex deployment and secrets.
Every push to `main` deploys both: `buildCommand` in `vercel.json` builds the site, then
pushes `convex/` to production with `CONVEX_DEPLOY_KEY`, set only for Vercel's production
builds. So a schema change must fit the data already there, or the deployment fails.
Previews have no settings of their own: they build, but nobody can sign in to them.

## Agent: eve

The chat agents are three [eve](https://eve.dev) agents in `agents/<name>/agent/`, on the
AI SDK, on `claude-haiku-5-5`, straight from Anthropic. When Claude fails three times, stays
silent for 20 seconds or is out of credit, `agent-shared/backup-model.ts` hands the same call
to Nvidia's free Nemotron through Vercel's AI Gateway, for five minutes. It never does so for a
refusal, or once words of the reply are on screen. The chat says so with `model-handoff.tsx`,
from eve's own record of which model wrote each step (`src/lib/chat-models.ts`). The free model
takes 5 requests a minute for everyone together, and Nvidia may keep what it is sent to improve
its models. The morning brief has no backup.
`eveTanStack()` in `vite.config.ts` serves each at `/eve/<name>/v1/*` with the app, and as
its own service on Vercel. Never add a root `agent/` folder: eve would then ignore
`agents/`. Restart the dev server after adding or moving an agent. Read the matching docs
in `node_modules/eve/docs/` before changing it.

- `convex/passes.ts` — jobs they passed on, left out of every search until undone.
- `convex/chats.ts` — titles and addresses of past chats, for the menu in the chat.
  What was said stays in eve.
- Three Mochis share every chat and hand it to each other: `interviews` prepares an interview
  or assessment, `connections` finds someone to refer them and writes the note, and `general`
  does the rest. What each is told and its only tools are in `agent-shared/mochis/`. The
  `switch_mochi` tool sets who talks now (`agent-shared/mochi-now.ts`, kept by eve with the
  chat). eve asks for the instructions and tools again before each model call, so a switch
  counts within the same reply, and the whole conversation stays.
- Which folder in `agents/` keeps a chat never changes: it is the Mochi the chat was opened
  with. `with` in the address and `agent` in `chats` say which, and neither means `general`.
  Only a button in the morning brief opens the other two.
- Each message reaches Mochi with the date and time where the person is (`clock` in
  `agent-shared/channel.ts`). The browser only says which time zone.
- `read_brief` gives any of them the brief that is on the home page. The brief itself is made
  by a fourth agent (`convex/briefAgent.ts`), which nobody talks to and which has no costume.
- `agents/<name>/agent/agent.ts` — model, when a long chat is summarized, and spend limit
  (`general` only: the other two never run out or close, on purpose).
  eve's default tools (shell, files, web) are off; keep them off.
- `agents/<name>/agent/instructions.ts` and `tools/mochi.ts` only pass on the shared set. To
  change how a Mochi behaves, edit its file in `agent-shared/mochis/`. It must start with
  "You are Mochi", or its traces lose their words.
- `bun --bun run build` does not build the agents, but Vercel does. After changing them, run
  `node ../../node_modules/eve/bin/eve.js build` in each `agents/<name>/`. Tracing may import
  `mochis/instructions.ts` but never the tools: eve refuses `show_form` there.
- The dev server doesn't notice changes in `agent-shared/`. Run
  `touch agents/*/agent/instructions.ts` after one, or Mochi answers with the old code.
- `agent-shared/tools/*.ts` — one file per tool. A new one goes in `mochis/index.ts`, only for
  the Mochis that may use it. The user always comes from the session, never from the model's
  input. `show_form` waits for the person, so it must stay a top-level `const`.
- People from `find_contacts` show as up to three cards (`contact-cards.tsx`). Choosing one
  sends "Write to …" with their id in a hidden second part (`src/lib/contact-pick.ts`).
  Tsenta has no request that returns people with their emails, so `findContacts` adds them
  (`convex/lib/emails.ts`), and stops at the first that uses one of the ten lookups a day.
- `get_applied_job`, and `job` in what `find_contacts` returns, are the posting behind
  something they applied to (`appliedPosting` in `convex/agent.ts`): from the application's
  job, otherwise by searching for the company and role. That search was never tried on the
  real Tsenta. Null when it can't be told, never a guess.
- `agent-shared/channel.ts` — the channel they all use. Accepts only a signed-in user's session token. Don't
  add `localDev()`: it can open every user's chat.
- Mochi's job searches leave out jobs the person has applied to or is applying to
  (`findJobs` in `convex/agent.ts`). Failed and skipped ones still show.
- `convex/agent.ts` — what those tools call. It needs `AGENT_SECRET`, so Tsenta
  tokens never leave Convex. Nothing here applies or sends: `offer_application` only
  shows a job with its Apply button, and `save_note` shows a note with buttons to copy
  or open it (`outreach-note.tsx`). Any other mail Mochi writes comes in
  a code block marked `email`; mails are
  drawn by `mail-card.tsx`, to read and copy only. A LinkedIn note looks like a message instead. The person's press does the rest.
- A button in the morning brief sends its words and a hidden second part naming the
  item (`src/lib/brief-ask.ts`). `agent-shared/channel.ts` looks that item up in the
  person's own brief (`briefContext`) and tells Mochi what to do, so Mochi starts at once.

Server-only secrets for the agent, in `.env.local` and on Vercel:
`ANTHROPIC_API_KEY` and `AGENT_SECRET` (the same value as in Convex). The backup model needs
`AI_GATEWAY_API_KEY` locally; on Vercel the project signs in to the gateway by itself. Never
give them a `VITE_` prefix.

The interface:

- `src/components/agent-chat.tsx` — the conversation, on `useEveAgent` from
  `eve/react` with the session token as `auth.bearer`. Fluid's `MessageScroller`,
  `ChatMessage` and `InputMessage`; what `find_jobs` returns shows as job cards.
- `src/components/inline-form.tsx` — a form drawn from Fluid's fields, used in the
  side panel. In the chat, the questions Mochi asks with the `show_form` tool are
  shown by `question-steps.tsx`, one at a time. The kinds of field, and the checks both the
  browser and the tool run on the answers, are in `src/lib/inline-form.ts`; the
  guide Mochi picks them with is in the tool's description. To add a kind, change
  all three. The form only collects answers, nothing is saved to Tsenta.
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
- `src/components/mochi-scene.tsx` — what went wrong, told with a picture: Mochi's own
  picture in the row changes and something joins it, and everything else in the row is
  put away for as long as it lasts. Each kind is one entry in `SCENES`, with a
  drawing per kind of problem, and only the words differ within one: `lost` (Tsenta didn't answer), `closed` (the
  job is closed) and `unsupported` (Tsenta can't apply on that site), `coins` (none left), `torn` (it
  didn't load), `waiting` (nothing there yet, so Mochi keeps its color). Anything in a row
  can ask for one with `<MochiScene>`; outside a row it brings its own Mochi.
- `src/components/add-on-tsenta.tsx` — the three steps for what can only be done on
  Tsenta, and `AddResume` for someone without a resume. Links are in `src/lib/tsenta-site.ts`.
- `src/components/no-page.tsx` — a wrong address, and a page that crashed.
- `src/lib/kept.ts` — answers typed and not sent, kept for this tab until sign-out.
- `src/components/cant-reach-tsenta.tsx` — when to show `lost` while waiting: after 20
  seconds of silence. A call that fails with `unavailable` shows it at once. A tool of
  Mochi's says it with the message in `src/lib/unreachable.ts`.
- `src/components/chat-row.tsx` — one turn in the chat: a picture, then
  16px text (set in `ChatText`). No names or times. Only the person's
  messages have a bubble: a thought bubble whose two dots lead to the face, which
  sits at the message's end, in the face's two blues. Mochi's are plain text. The
  person's long messages are clipped to three lines with "Show more". Mochi, the mascot (a tall bear
  in sunglasses), is on the left, the person on the right with the same face for
  everyone. `src/components/mochi-picture.tsx` and `src/components/person-face.tsx` share one style: no
  background, two shades of one color (green, blue), thick wobbly lines and
  little detail. The person's face takes the text color, and
  stands in for "you've" in the home screen's summary. In a chat each of Mochi's
  rows wears the costume of who said it (`MochiAgentContext`): a tie and briefcase for
  interviews, a mail carrier's cap and bag for connections. A switch starts a new row, so
  what was said before keeps its look (`piecesOf` in `agent-chat.tsx`). A line above that row says
  who took over, and Mochi changes costume there behind a smoke bomb (`mochi-handoff.tsx`, `smoke-bomb.tsx`). The lines must show on both the light and the dark page. Not
  used at the moment: `mochi-dog.svg` (set aside, same style), `mochi.png` (the
  old painted cat) and `mochi-signature.png` (the handwritten name).
- `src/components/message-actions.tsx` — the buttons under a message, in
  `ChatMessage`'s own `actions` slot: Copy on both sides, and
  Ask again on Mochi's latest reply. Eve can't rewrite a chat's history, so Ask
  again sends the last message again.
- `src/lib/mochi-greetings.ts` — Mochi speaks first in a new chat. The lines are
  placeholders. The browser sends the id of the one it showed with the first
  message, and `agent-shared/channel.ts` records that line in the history, so the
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
- `src/components/providers.tsx` — theme provider + `FluidRoot`. Signing in and the
  dashboard's data are in `src/routes/_app.tsx`, so `/components` works without them.
- `src/lib/`, `src/hooks/` — shared Fluid systems (shape, size, icons,
  surfaces, springs, fluid hover).
- `src/routes/__root.tsx` — root layout: `<html style="--fluid-accent">`,
  providers, `HeadContent`/`Scripts`.
- `src/routes/_app.tsx` — the shell with the sidebar
  (`src/components/app-sidebar.tsx`), shared by the pages in `src/routes/_app/`.
- `src/routes/_app/index.tsx` — the dashboard. What it shows is `src/components/home.tsx`.
  The components page shows its sections one by one, not the whole page.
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

## Mood model

`src/lib/mood/` reads once a second whether a signed-in person seems confused, frustrated or
lost, from how they move the pointer, press, scroll and type. Nothing on screen uses it yet, on
purpose: it is often wrong. It collects what the next model is trained on.

- `watch.ts` listens to the page, `signals.ts` makes the 33 numbers, `model.ts` runs the trees in
  `model.json`. It never reads text, and works for a mouse or trackpad only, not touch.
- `model.json` was trained on made-up people, so never treat a reading as true. It fits
  `signals.ts` exactly: change one only together with the other.
- `MoodProvider` (`src/components/mood.tsx`) is in `routes/_app.tsx`. `useMoodTask` says which
  step they are on; so far only applying does (`application-timeline.tsx`). `useMood` gives the
  mood.
- In development, `mood()` in the browser console shows the reading and the last episodes.
- It sends PostHog `mood_sample`, chosen by the user: when a mood starts, and at a random moment
  about once a minute (`why`). It holds the guess, the 33 numbers, and the last pointer moves,
  presses and scrolls they came from, with a link to that moment in the recording. Never add
  text, labels or which key. A guess is not a fact about someone: don't put it on their person.
- Reacting to it on screen is the user's decision.
- The simulator, training and labels are outside this repo, in
  `~/Claude Code/Browser mood detection model`.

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

<!-- posthog:setup:start -->
## PostHog

Usage data goes to PostHog project 851241 (`posthog.json`). Without its token, it is off.

- Never send what a person wrote or received: resumes, answers, mail, names, email
  addresses, codes or tokens. Send ids, counts, choices and error codes. Autocapture stays off for
  the same reason. Heatmaps are on: they send only where someone pressed, moved or scrolled. The
  free plan collects them for three addresses at most, which are those of the saved heatmaps in
  PostHog: `/` and `/agent` on the live site, so never on localhost.
- Two exceptions, chosen by the user. The email someone signs in with is on their person in
  PostHog (`session.tsx`), so people show by email instead of id: nowhere else, and never in an
  event. And chats: PostHog gets Mochi's instructions, what the
  person writes and what Mochi answers, and never what a tool was given or returned, our notes
  to Mochi or eve's summaries (`agent-shared/ai-messages.ts`).
- Recordings are on, and `src/lib/watch-use.ts` decides what they show: our own fixed labels,
  with all other text, links and pictures hidden and form choices blocked. A new fixed label
  goes in its list. It also sends `button_pressed`, `disabled_button_pressed` and
  `repeated_press`.
- In the browser, use `usePostHog()`, and capture only when there is a session token: the
  components page has none. `session.tsx` puts `mode` (`live` or `sandbox`) on every event
  once someone is signed in.
- `agent-shared/instrumentation.ts` reports the chat agents, and `convex/lib/posthogAi.ts` the
  morning brief, without any content: its prompt is made of mail and jobs. Neither says the mode.
- Each file in `agent-shared/mochis/` has a copy under Prompts in PostHog (`mochi-general`,
  `mochi-interviews`, `mochi-connections`), so versions can be compared. The file is what runs.
  After changing it, publish the new text there and raise its number in `PROMPT_VERSIONS`
  (`agent-shared/instrumentation.ts`).
- `VITE_PUBLIC_POSTHOG_PROJECT_TOKEN` and `VITE_PUBLIC_POSTHOG_HOST` are in `.env.local` and on
  Vercel. The brief reads `POSTHOG_PROJECT_TOKEN` and `POSTHOG_HOST` from Convex.
<!-- posthog:setup:end -->

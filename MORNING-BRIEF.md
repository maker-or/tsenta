# Morning brief

A small copy of itself in the sidebar, above the coins: the blue art and the punched paper, with
only "Brief" on it. A phone has no sidebar, so there it is a card of its own across the top of
the dashboard, with the day and the first thing in it, never in the bar with the menu and the
coins. Pressed, it grows into the brief, at 80% of
the width (the whole screen on the components page only), and closing puts it back (on a phone it slides up over the whole screen). Its timing is in `src/components/brief-card.tsx`. It
shows once a brief is ready, and stays until the next one comes, for three days at most. People don't know which feature to pick, so the brief opens
the right one for today. It also helps them grow, with something worth reading.

The logo in the sidebar opens a menu that starts today's brief, whatever the time, or opens the
one there already (`src/components/logo-menu.tsx`, `start` in `convex/briefs.ts`). It is how to
show it to someone new. One that failed is made again, up to ten tries a day.

`/morning-brief` shows it with made-up content, and `/components` has all its states.

## Four parts, equally important

They look alike on purpose: the same size of title, the same buttons. A part with
nothing in it is left out.

1. **Get ready for what's next.** At most two interviews, assessments, offers, reminders
   or messages that need a reply, from the mail of the past three days in their Tsenta inbox. Older mail
   isn't brought up again: they may have dealt with it, and we can't see that. Only an interview
   in the next three days may come from an older mail. Never worked out from
   the stage of an application.
2. **Where to look today.** One job title, a reason, and how many jobs were posted this
   week for up to three related titles. The chart is left out when there are too few.
3. **Ask for a referral.** Up to three applications sent 10 to 60
   days ago with no answer in their mail. A company isn't brought up again for the next
   seven briefs. We say we haven't *seen* a reply: it may have gone to their own email.
4. **Worth your time.** Up to three articles from the past 45 days, from the sources in
   `convex/lib/reading.ts` (software, testing, design). None for other fields yet.

If something didn't load, the brief says what, and never that there is nothing. Keep
application counts, forms and approvals on the dashboard.

## The brief agent

`convex/briefAgent.ts`. Separate from Mochi, with its own instructions and read-only
tools: `check_mail`, `read_mail`, `compare_roles`, `list_quiet_applications`,
`find_reading`. Without target roles on their profile, it goes by the titles of jobs
they applied to. It picks, and writes one line for each pick. Names, counts and links come
from the tools, and a date is shown only if the mail has those exact words. If the model
can't be asked, the same facts show with plain words.

## Once a day

One brief per person per local day, made at 8 AM. Live and dummy data each have their own. If 8 AM has passed without one, as
on their first day, it is made when they open the app. A failed one is tried again by
itself, three tries in all. One with nothing in it never shows.

## Buttons

Each one opens Mochi, who starts right away: nothing to type. How the context gets there
is in `AGENTS.md`. For a referral, Mochi shows up to three people as cards, with
the emails that cost no extra lookup, and writes to the one they choose. Only the person can send it.

## Checked on a real account

Mail, tracked applications, finding people, an email lookup and a saved draft. The
allowance is 10 lookups a day. Not seen yet: running out of them, a company or email that
can't be found, and an application that is really 10 days old.

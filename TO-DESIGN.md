# To design and fix

What is left, most important first in each part. Things found while using the app go
under "New finds". Remove an item once it is done. Numbers are never used again.

Before adding or designing anything, look at "Already decided": most new problems are
one of those in another place, and need no new design.

## Already decided

| When | What they see |
| --- | --- |
| Something can't be reached | Gray Mochi with a broken line, Try again |
| Something failed and can be tried again | "Something went wrong", Try again |
| An application didn't start | Mochi with a crashed paper plane, Try again |
| Mochi failed, is too busy, or sent nothing | Mochi with a pulled plug, a pile of messages or an empty bubble, Try again |
| Our AI credit ran out | Mochi says so in plain words, Try again |
| The chat is over | Mochi with a long bill, Start a new chat |
| The job is closed | Mochi with a lock, Show similar jobs |
| Tsenta doesn't support the site | Mochi with a crossed-out sign, Show similar jobs |
| The app is opening | The logo as a candy cane, for Christmas |
| Out of coins | Pirate Mochi with an empty chest, Upgrade |
| They stopped a reply | Mochi with a stop sign, Ask again |
| They put a job off or skipped it | Mochi says so, Continue applying |
| It can only be done on Tsenta, like adding a file an employer asks for | Three steps, Open Tsenta, I've added it |
| Signed out, or the Tsenta connection ended | The sign-in screen, then back to the same page |
| Our own server can't be reached | Gray Mochi with the broken line, "Can't connect right now" |
| A wrong address | Gray Mochi with the magnifying glass, Go to dashboard |
| They have been through every job | Green Mochi with confetti, Find more jobs |
| They have no resume on Tsenta | The three steps |
| Mochi is working on an application | Stop applying, next to the cloud |
| They don't like the tailored resume | Change it: say what to change, or use their own |
| They applied to a top match | It says Applying, then moves to Your applications |
| They passed on a job | It is gone for good, with Undo |
| They want something another Mochi does | The same chat goes on. Mochi says nothing about it: under their message comes a small "Switching to interviews" until the new one speaks ("Switched to interviews"). It comes in wearing the old costume, throws a smoke bomb at its feet and steps out in the new one while the smoke slides off and becomes the thinking cloud, only while they watch: a chat opened again shows it changed. What was said before keeps its look (`mochi-handoff.tsx`, `smoke-bomb.tsx`) |
| Mochi is asked for something it can't do | It says so, and where to do it |
| We changed one of their Tsenta settings | A line above the first resume. We don't change it back |
| A salary | LPA when the employer says CTC, otherwise the amount with its currency |
| A status, or a fact about a job | Plain text, never in a pill, since our buttons are pills. Only things to do are buttons, and a status never stands beside a button that already says it: people pressed "Needs you" instead of Continue |
| The buttons that end a step | The way out on the left, the main one last. Three on a phone or in the side panel: the main one gets a full line under the other two (`button-row.tsx`). Never let them wrap by themselves |
| Something starts that costs coins, for several jobs at once | A notice with the price and Undo, for 6 seconds. Nothing starts before it is over |
| Dragging something on a page that scrolls | With a finger, hold still for 0.3 seconds first; before that the page scrolls and nothing changes. A tap still works, and a mouse drags at once (the month in `monthly-summary.tsx`) |
| The morning brief on a phone | A wide card of its own above the numbers: the day on the blue art, then "Brief" and its first line on the punched paper. Never shrunk into the top bar (`BriefBanner` in `morning-brief.tsx`) |
| Another model takes over in the chat | A quiet line above the reply with both names and marks: "Switching models" until it speaks, then "Switched models". Again when Claude is back (`model-handoff.tsx`) |
| A form with questions still to answer | Those first, then "Check the rest" with the others |
| An application needs them | The top lines on the home page say how many, and lead to Your applications. The chat never calls it out |

## To try

These need a signed-in account.

- [ ] **Everything new, signed in:** passing and Undo after a reload, changing a resume,
  using your own, stopping, and answers kept after a reload.
- [ ] **F11. More than 100 applications.** All of them are read now, but it was never
  tried with that many.
- [ ] **C1. The date picker on a real phone.** It hides the year when it is this year.
- [ ] **C5. The same chat open on a phone and a laptop.**
- [ ] **Mochi on `claude-haiku-5-5`:** ask it about applications, pay and the things it
  can't do, to see what was only the test model.

## Set aside

- [ ] **D8. The resume or the form changed while they were reading it.** Small error text
  that is easy to miss.

## New finds

Add anything here, however rough. We sort it later.

- [ ] **Long job titles are cut off on phones,** in Top Matches and Your applications.

# To design and fix

Things found while using the app. We collect them here, then sit down and work
through them together. Nothing here is started until then.

- **Design** means it works, but needs a proper look or wording.
- **Fix** means it does the wrong thing.

When one is done, tick it and leave it in place.

## What is behind most of these

Eight questions. Ask them of every new screen, button and message.

1. **Does silence ever mean something?** If something ended, stopped or found
   nothing, say so. (D1, D13, D14)
2. **Is the reason known, and does the next step fit it?** One "Try again" for
   every problem is wrong most of the time. (D2 to D5, D12, D15, D16)
3. **Is it a status or a button?** (D12)
4. **Does it survive a reload, a new chat or a second device?** (F1, F3, D17, D18)
5. **Does Mochi know what the app knows?** If not, it will make something up.
   (F4 to F8, F12)
6. **Can they get out?** Stop, go back, change their mind, say no to a part.
   (D19, D20)
7. **What if there are two, none, or a hundred?** (F9, F10, F11, H7, H8)
8. **Is it in the right place, and only there?** (H1, H2)

"Seen" below means it happened in a test copy. "Read" means it follows from the
code, but nobody has watched it happen yet.

## Design

### Start here

- [ ] **D1. Tsenta is slow or down.** The thinking cloud stays with no time limit
  and no explanation. The only case that can still feel stuck.
  Decide: how long before we say something, what we say, what they can do.

### When an application doesn't start

- [ ] **D2. The job is closed, or Tsenta doesn't support the site.** Shows "This
  didn't start" and the reason. Nothing to do next.
  Idea: offer similar jobs, or a link to the posting.
- [ ] **D3. No applications left.** Shows "This didn't start. You have no
  applications left." No way to get more, and no date they come back.
- [ ] **D4. They pressed "Not now" on the questions.** Also shows "This didn't
  start", which is harsh for something they chose.
- [ ] **D5. Tsenta didn't confirm the start.** Shows "We couldn't check this one.
  It may have started." and Try again.

### While it needs the person

- [ ] **D6. Something can only be added on Tsenta.** A plain gray note, with no
  link to the right place.
- [ ] **D7. The resume or the form didn't load.** Small gray text and Try again.
- [ ] **D8. The resume or the form changed while they were reading it.** Small
  error text that is easy to miss.

### When it ends badly

- [ ] **D9. The employer's form rejected it.** Shows "This wasn't sent" and the
  reason. Should also make clear that the application was given back.

- [ ] **D12. "Not sent" is a status, but it looks and works like a button.** On a
  job card, pressing it only opens the side panel. Show the status as plain text or
  a badge, and make the button say what it does. Its words depend on why the
  application wasn't sent:

  | Why it wasn't sent | Status | Button |
  | --- | --- | --- |
  | They haven't finished: details or form answers are missing | Needs you | Continue |
  | They filled in everything, and Tsenta or the employer's site failed | Not sent | Apply again |
  | It couldn't be confirmed (see D5) | Not confirmed | Check again |
  | They skipped it | Skipped | Apply |
  | Something can only be added on Tsenta (see D6) | Needs you | Open Tsenta |
  | It can never work: job closed, or site not supported (see D2) | Closed, or Not supported | None, or View posting |
  | No applications left (see D3) | Not sent | To decide |

  - Continue goes back to the question they stopped at, with their answers kept
    (needs F3). Apply again must not ask everything a second time.
  - Today "Not sent" covers every failure, and unfinished ones say "Review". The app
    knows the reason when a start is refused, but loses it on a reload (needs F1).
    For one that fails later, the list only says "failed": the reason takes a second
    request, in Tsenta's own words. Check whether real failures carry a code we can
    sort by, and whether an employer's site can reject an answer they gave. That one
    needs "Fix answers", not "Apply again".
  - The same goes for "Applying", "Applied" and "In progress": also statuses drawn
    as buttons.
  - Use the same words on the chat's cards, the dashboard and the side panel.

### The chat itself

- [ ] **D10. Mochi can't reply.** Shows "The agent couldn't finish that." in gray,
  which doesn't sound like Mochi.
- [ ] **D11. The chat hit its limit or can't be continued.** Gray text and "Start
  a new chat".

- [ ] **D13. Mochi answers with nothing.** Only the person's message stays: no
  reply, no error, no way to ask again. Seen. Weak models do this now and then.
- [ ] **D14. They pressed Stop.** The cloud disappears and nothing takes its place.
  Seen. Idea: "Stopped", with Ask again.
- [ ] **D15. No internet, Mochi too busy, and a broken Mochi all look the same:**
  "The agent couldn't finish that." Seen for no internet. Try again also puts the
  same message in the chat a second time. Seen.
- [ ] **D16. The Tsenta connection ended.** The message says "Sign in again", but
  the only button is Try again, which can't work. Read.

### Getting in and coming back

- [ ] **D17. A new chat doesn't mention what is waiting.** Two resumes were waiting
  for approval and a new chat only said hello. Seen. The dashboard does show them.
  Nothing reaches someone who has closed the app.
- [ ] **D18. Old chats can't be found.** The Agent tab always opens a new one, so the
  last conversation is only in the browser's history. Seen.
- [ ] **D21. The app can't reach our server.** Only the logo, still there after 20
  seconds, with no words. Seen. Reopening a chat without internet is similar: gray
  lines and no explanation, though it recovers by itself. Seen.
- [ ] **D22. A new person has no resume on Tsenta.** Mochi can say so, but nothing
  leads to where they add one. Read. The first testers may well start here.
- [ ] **D23. A wrong address** shows a bare "Not Found" with no way back. Seen. A
  crash has no designed page either. Read.

### Changing their mind

- [ ] **D19. They can't stop an application that has started.** Stop only stops
  Mochi's words. Until the resume is ready there is no button at all, and Mochi has
  no way to cancel either, so it must not say that it did. Read.
- [ ] **D20. They don't like the tailored resume.** The only choices are approve it
  or skip the job. Read. Idea: ask for changes, or use my own resume.
- [ ] **D24. "Skip this job" happens at once,** with no undo. Read. Applying again
  later starts from the beginning.

### Asking for what Mochi can't do

- [ ] **D25. Likely requests with no answer designed:** "apply to this link",
  "here is my resume", "take back my application", "tell me when they reply". Mochi
  has no tools for these. Read. Decide what it says and where it sends them.

## Fix

- [ ] **F1. The reason is lost after a reload.** A closed job then shows "Nothing
  was sent" and a Try again that can't work. The reason isn't saved anywhere.
- [ ] **F2. The coin count can be one too high** until a reload, if Tsenta's list
  of applications was down when an application started.
- [ ] **F3. Unsent answers are lost on a reload.** The questions are asked again
  from the start.

- [ ] **F9. Two openings with the same title at one company get mixed up.
  Fix this first.** They pressed Apply on the New York one. It started and used a
  coin, but the chat said "This didn't start. Nothing was sent". Try again then
  applied to the San Francisco one, which they never chose, and used a second coin.
  Seen. Nothing goes to the employer without a later approval. Cause: the chat finds
  the job by the words "Apply to Frontend Engineer at Lanternfield", which are the
  same for both. Fix: keep the job's id with the press, and show the city when two
  names match.
- [ ] **F10. A second search hides the first.** Ask for product and design jobs
  together and only the last search shows cards. Seen. Fix: show both, unless the
  second is a wider retry of the first.
- [ ] **F11. Only the newest 100 applications are loaded.** Older ones would show
  Apply again. Read. The server's own check should be tested past 100 too, since
  each account has 200.
- [ ] **F13. A job description that fails to load** shows the error as if it were the
  description, with no Try again. Read.
- [ ] **F14. A question they answer by typing in the message box** disappears and
  leaves Mochi's picture alone with nothing beside it. Seen.

### What Mochi gets wrong

- [ ] **F4. Mochi offers a job they already applied to.** Asked about Lanternfield,
  it said "Let me know if you'd like to apply", right after listing it as sent.
  Cause: `get_job` returns nothing about their application, so Mochi has to
  remember it. Fix: put the application's status in what `get_job` and
  `offer_application` return, and show no Apply button for a sent job.
- [ ] **F5. Mochi makes up why an application isn't there.** It said Cinder
  Analytics was "still waiting for your confirmation" because they "haven't
  pressed Apply". They had, and the job was closed. Cause: Mochi is told about the
  press but never how it ended. Fix: save how it ended (also fixes F1) and give it
  to Mochi with the list of applications.
- [ ] **F6. One job looks like two.** Pebble & Oak shows as sent and as a "second
  listing" that was skipped. It is one job, skipped and then sent. Fix: return only
  the latest try for each job.
- [ ] **F7. Mochi calls the employer's own salary an estimate.** Lanternfield lists
  $145k–$180k itself. Fix: return one pay line that already says whose number it is.
- [ ] **F8. "Applied" includes jobs that weren't sent.** Failed and skipped ones are
  in the same table. Decide: list the sent ones, then mention the others.

- [ ] **F12. Mochi doesn't know what is on their screen while applying.** Typing
  "looks good, send it" at the last step does nothing, since only the button counts.
  That rule stays, but Mochi should know which button to point to. Read.

After these, ask the same questions on the test model and on the planned one,
`claude-haiku-5-5`, to see what is left that is only the model.

## Home page

Design and fixes together, since most need both. The rule behind the first five:
**Top Matches is for deciding, Your applications is for what they decided.** A job
is in one of them, never both.

### Top Matches

- [ ] **H1. Jobs they applied to stay in Top Matches.** All three places can be
  taken by them, so nothing new shows. Seen. Cause: the home page asks Tsenta for
  matches without leaving those out, which Mochi's search already does. Fix: leave
  them out and fill the places with the next jobs. Decide what is seen at the
  moment of applying: a short "Applying", then the row moves away.
- [ ] **H2. Pass shows on jobs they applied to.** Never show it there. It is also
  misleading: passing one that waits for review only hides the row, and the
  application goes on waiting. Seen.
- [ ] **H3. Passed jobs come back** after a visit to the Agent tab or a reload. Seen.
  Mochi can still suggest them too. Read. Fix: save them, and offer Undo.
- [ ] **H4. For a moment every job says Apply,** also ones they applied to, until
  the applications have loaded. Seen. If they fail to load, it stays that way. Read.
  Fix: no buttons until it is known.
- [ ] **H5. Apply all doesn't say what it does.** One press starts up to three
  applications and uses a coin for each, with no number and no question. Read. When
  there is nothing to apply to, it stays there in gray with no reason. Seen. Idea:
  "Apply to 3", and hidden when there are none.
- [ ] **H6. Show more leads to the same jobs.** It opens Browse jobs, which repeats
  the ones just seen and ends without a word after 20 at most. Read.
- [ ] **H7. Nothing left** is one gray line, "No more jobs to show", while Your
  applications has a drawing. Seen. Three cases need their own words: they decided
  on every job, there were no matches, or they have no resume on Tsenta. Each needs
  a next step, such as asking Mochi to look wider.

### Your applications

- [ ] **H8. Only the newest five show,** with no way to see the rest. Read. An older
  one that needs them is out of sight. Tracker, where one would look, is empty (H12).
- [ ] **H9. Everything looks the same.** "Resume ready" needs the person, but has the
  same gray badge as one that needs nothing. Seen. Put those first, with a button.

### The rest of the page

- [ ] **H10. The top line with nothing to count** reads "sent 00 applications,
  landing 00 responses and 00 interviews" to a new person. Seen. The three company
  logos are always the same, whoever they applied to. It doesn't change when they
  send one, only after a reload. Read. "01 applications" is wrong too.
- [ ] **H11. Upgrade does nothing when pressed.** Seen. (The card's constant "only 25
  left" warning is gone: it is now one row, "25 coins left".)
- [ ] **H12. Five tabs are not real:** Auto Apply, Tracker, Networking, Profile and
  Interview all show the "Hire me to complete" joke. Read. Hide them before other
  people use this, or build them.
- [ ] **H13. Made-up numbers in the search box.** Typing @ shows "22 roles", "14
  roles". They are fixed in the code. Read.
- [ ] **H14. When Tsenta is down,** the page has two separate errors, a top line of
  dashes, and no coins. Read. Try again on the matches reloads the whole page's
  numbers, but not Your applications. Idea: one message for the page.

## To check

- [ ] **C1. The date picker on a phone.** Not tested there yet.
- [ ] **C2. The date picker hides the year.** It shows "Mon Dec 28". The full date
  is what gets sent. Decide if the year should show.

- [ ] **C3. Salary in LPA for everyone.** Right for India. A job that pays in
  dollars, or a tester elsewhere, needs another unit.
- [ ] **C4. An application that never moves on,** and a list that stops updating
  halfway. Both probably end as an endless cloud (D1). Not tried yet.
- [ ] **C5. The same chat open on a phone and a laptop.** Not tried yet.

## New finds

Add anything here, however rough. We sort it later.

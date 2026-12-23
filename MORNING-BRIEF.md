# Morning brief

The standalone /morning-brief route is a visual study with illustrative copy. The Digest stacks three full-width sections in a single scrollable column at every screen size. December uses the Rudolph mark with sweepable snow.

## A daily starting point

The brief gives people a reason to open the right part of Tsenta at the right time. An upcoming assessment can lead straight to test prep. A shift in hiring can open a focused search with Mochi. A useful technique can lead to a Tsenta article or newsletter alongside selected external resources. Each handoff should carry enough context for the person to start without explaining their situation again.

## Three questions, in order

1. **What should I prepare for today?** Show confirmed commitments, deadlines and personal decisions such as choosing a time. Include enough context for someone relying on Mochi alone. Add a specific preparation suggestion for someone who already knows the event.
2. **Where should I focus my search today?** Give one direction with a reason grounded in the person's profile, preferences, time and available evidence. A commitment can change the recommendation without appearing twice. On a free day, go straight to the search direction.
3. **Where is my field heading?** Pick up to three relevant stories or resources in any mix of formats from a fixed set of sources for the closest track (software development, testing or design). Include source, date and personal relevance. The source list is still open.

Skip sections without useful evidence. Keep application counts, pending forms, resume approvals and Top Matches on the dashboard. No recap checklist.

## Future behavior

A separate morning brief agent will have its own instructions and exercise judgement without day classifications. Offer help in the brief. Only when the user asks should Mochi generate preparation, drafts or deeper searches. Resume tailoring stays with Mochi. No backend or agent work is part of this visual study.

## Presentation

Center the entire brief over the faded home screen at 80% of the viewport width, including the cobalt and sky-blue artwork, date and paper. The sheet takes 77% of the brief and sits flush with its right and bottom edges. Keep the rounded top-left corner, six punched holes and date in the lower-left margin. Scroll the content inside the sheet.

## Daily generation

The home logo menu and the 8 AM schedule share a single operation. Use the user's local calendar date and saved time zone. Atomically claim the user and date in Convex before starting the model. Return the existing brief or in-progress state on subsequent requests. Opening at 7 AM consumes that day's run. Neither 8 AM nor a later click should generate it again. Persist the result, including an empty result. Surface failures separately and prevent automatic duplicate model runs.

## Comparing specializations

The brief agent chooses related searches from the profile and shared preferences. For example, within design it might compare mobile design, UX design and interaction design. These search terms can change with the person. The curated news tracks remain fixed.

A read-only compare_role_demand tool should run comparable searches with the same location, work arrangement, experience and posting window. Return dated counts, coverage, overlap and representative requirements. Deduplicate by listing ID within each group and identify listings shared between groups. Check titles where keyword search includes skills and company names. Distinguish an incomplete or failed query from zero matches.

Use all matching postings for the volume comparison and flag which remain open to the person's search. Use the insight once, in Your search when it changes today's focus or in the industry section when it explains a broader pattern. Use wording limited to the listings observed on Tsenta. Only report growth with comparable observations across distinct periods. Suppress weak comparisons.

## Quick actions

Offer a short action alongside the suggestion it belongs to. Examples include “Practise this interview”, “Draft a reply” and “Explore UX roles”. Open Mochi at /agent on a press. Pass a brief item reference and action through the app's in-memory handoff. Resolve the user's own item server-side and check any time-sensitive detail before acting. Keep private context out of URLs. Only then should Mochi do the requested work. Drafting does not authorize sending.

## Shared experience

Configure both agents with the same Eve memory provider, explicit environment-specific namespace and trusted per-user scope. Scheduled work must resolve the same user identity as chat. Keep sandbox and live memories separate. Remember confirmed preferences, corrections and dated feedback on strategies. Keep suggestions distinct from accepted preferences. Exclude raw messages, credentials and full resumes. Read current commitments from their source and use Convex for daily uniqueness and exact brief history.

## Deferred verification

The sandbox can exercise keyword searches on its small fictional inventory. It cannot establish actual demand, inbox coverage, interview times or assessment deadlines. Defer live API discovery and external feeds. Never infer an appointment from a tracker stage. If a source could not be checked, avoid claims that the day is clear.

## Digest sketch

Begin directly with two short lines about today under Rudolph. Underline the key detail in blue and offer one primary action. Allow natural wrapping on phones. Keep the clock and meeting time together. Follow the opening with a full-width job posting comparison and recommendation, then three full-width picks under “Worth your time”. Use the thumbnail icon to indicate format. Show the source, time commitment when known, reason for choosing it and an appropriate action. Skip filler when fewer resources qualify. The current buttons open local previews with illustrative text.

Use the resource link’s Open Graph image when available. Reserve the same aspect ratio for the local illustrated cover so the layout stays still during loading and on failure. The visual study uses the fallback artwork until curated links and metadata are supplied.

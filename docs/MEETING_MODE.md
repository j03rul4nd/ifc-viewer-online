# Meeting mode

A guided tour, used to run a meeting: coordination, client review, site.

## Why it is like this

A coordination meeting is a series of decisions over the model, against the clock.
Each issue needs its view ready, and each one should end with a decision or a task
with an owner and a date. Open tasks start the next meeting.

| Need | What we have |
|---|---|
| Arrive with the agenda ready | *Agenda from issues*: open BCF topics with a viewpoint become stops, highest priority first |
| Show the spot, not look for it | Each stop keeps camera, isolation and section planes; `R` returns to the view |
| Speak without reading the screen | Presenter window: private notes, next stop, time left |
| Write down what was agreed | `N`: task or decision, tied to the stop |
| Send it out | Minutes: copy, CSV, add to Issues, BCF |
| Continue next week | Saved presentations; open tasks come back as "from earlier meetings" |

Sources: [archgyan](https://archgyan.com/how-to-run-bim-coordination-meetings/),
[BD+C](https://www.bdcnetwork.com/5-tips-running-successful-bim-coordination-meeting),
[Trimble Connect](https://help.trimble.com/doc/trimble-connect/trimble-connect/connect-for-browsers-3d-viewer/live-collaboration-beta-in-trimble-connect/host-or-participate-in-a-live-collaboration-session),
[Revizto](https://revizto.com/en/the-live-meeting-with-revizto-5),
[PowerPoint presenter view](https://support.microsoft.com/en-US/PowerPoint/training/use-presenter-view-in-powerpoint).

## Keys

Arrows, Space, PageUp/PageDown (wireless presenters) move · `N` note · `P` presenter
window · `L` pointer · `B` or `.` black screen · `R` back to the view · `F` full screen.

## Rules

- **Private notes never leave the browser.** `tourShareLink.ts` does not encode them.
- **The audience does not get the tools.** They show only when presenting in the app,
  not in an embed (`presenting` in `TourPlayer`).
- Presentations live in `localStorage` (`ifc-presentations:v1`, 40 at most) without
  snapshots. They find their models again by file name, so the model must be open.
- Adding to Issues twice does not duplicate: an item keeps its guid.
- The presenter window is a portal into a popup: same stores, nothing to sync.

## Not included

Following the presenter's camera from another computer. It needs a server session;
today people share the screen.

## Code

`src/lib/meeting/` (pure, tested) · `src/stores/meetingStore.ts` ·
`src/components/meeting/` · `TourPlayer.tsx`, `TourRecorder.tsx`

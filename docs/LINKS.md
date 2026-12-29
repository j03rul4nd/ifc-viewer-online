# Links to one thing, and the meeting

What must be true, written before the code. Each line has its test, with the
number in its name, but for L6: that one is of the server, and nothing here proves it. The contract is in `docs/WORK_FAST.md`, part P.

People talk in Microsoft Teams, in Google Chat and by mail. A link to a task, an
issue or a photo goes there, and only their company opens it.

## What a link is

`/workspace/go/<letter>/<ids>?c=<company>` and nothing else. In a preview it also
carries the switches that the address needs to exist (`round=1`…). It has no
`#`: signing in would lose it.

- **L1** The address has nothing to read: no title, person, file, project, floor
  or day. It does not even say in words what kind of thing it is.
- **L2** Only ids that a computer made get in. If one looks like a word there is
  no link: better none than one that says a name.
- **L3** Reading it back gives the same thing, for the sixteen kinds. What is
  changed, cut or made up gives nothing, and never an error.
- **L4** The same thing gives the same link in every computer. An issue goes by
  its guid and never by its number, which is another one in each browser. Two
  tasks written in the same instant are told apart; if they cannot be, both are
  shown and nobody guesses.
- **L5** Of the company it only says its id, and only if the project is shared
  in it.
- **L6** A link is not a key. It gives no permission and carries no data: what
  protects a project is the server, that only gives it to its company.

## Copying

- **C1** Two forms at once: the name as a link with one short line for programs
  that paste rich text, and the name and the address for the others.
- **C2** The name is written by whoever copies, to whoever they choose. It is in
  what is copied, and never in the address.
- **C3** A name with `<`, `&` or quotes is pasted as it is written, and never
  runs as code.
- **C4** "Link copied" is only said when it was. If the browser does not let us,
  the address is shown, selected, to copy by hand.
- **C5** Next to it, who can open it. Not shared: only you. Shared, and the last
  work not sent yet: they do not have it yet. Not known: that it is not known.
  It is never offered as if it worked when nobody else can open it.
- **C6** "Open in Teams" is there only when somebody else can open the link, and
  it takes the link and nothing else.
- **C7** The key `y` copies the link of what is open. Not while writing, not with
  Ctrl or Alt, and not when the keys of one letter are off.

## The door

- **D1** Without a session: sign in, and back to the same address.
- **D2** Of another company: a door that says neither what it is nor its name nor
  its project, whatever is in this browser.
- **D3** Until the company is known nothing is said, not even the kind.
- **D4** Of the company, and the project is not here: one press brings it and
  goes on to the thing itself.
- **D5** Not here and not shared: it is said that way, and who can share it.
  Never "it does not exist".
- **D6** The project is here and the thing is not: it may have been deleted or not
  have arrived. Both are said, and it can be looked for again.
- **D7** It is here: it opens exactly there, and going back does not fall in the
  door again.
- **D8** Without accounts nobody is asked to sign in: what is here opens, and what
  is not is of another browser.

## The meeting

- **M1** What was finished since the last meeting is what has its day of end after
  it, and nothing else. The first time it counts from the last working day, and
  says from which day.
  What was called done and the last version still has is told apart, never as
  finished, and on every day until somebody opens it again.
- **M2** Nothing that is late is left out, and what has no person has its own turn.
- **M3** People and projects go in the order of the alphabet. Nobody is counted,
  compared or given a mark.
- **M4** What is blocked says by what; what waits for an answer, by whom.
- **M5** Everything done there can be undone.
- **M6** Ending it writes when it was, and the next one counts from there, also
  twenty minutes later. Closing the page in the middle does not count as a
  meeting: it goes on, in any tab of the browser, until nobody has touched it for
  two hours. The next one then has its clock at zero, and what was decided in the
  one that nobody closed is still told.
- **M7** The arrows go through the turns, and not while somebody writes or has a
  window open.
- **M8** In the summary a thing has a link only if others can open it. How many
  have none is said once.
- **M9** The summary begins with what was decided on the page of the meeting: what
  was written, given to somebody else, moved to another day or opened again, with
  who and when, and what there was before. It is read from what there is now:
  changed twice it is said once, and undone it is not said. What was finished is
  told as finished. What is changed on another page is not of the meeting.
- **M10** What is half written waits for its person or its point, and is never in
  the field of another. It goes when it is saved or emptied.
- What is for one of the next seven days is said in the turn of its person. What
  is later, or has no day, opens there with a press, and at once when there is
  nothing else: nobody leaves the meeting to see it.
- The summary is read another day: it says its days in full, never “tomorrow”.

## Microsoft Teams and Google

- Teams has an address to share a page: `https://teams.microsoft.com/share` with
  `href`. Microsoft documents its button ("Share to Teams from web apps") and
  the button's own script (`teams.microsoft.com/share/launcher.js`) opens that
  address; we open it ourselves so as not to load a script of others in the page.
  `preview=false` is what the same page advises for links that ask to sign in.
  Microsoft says it works only in Edge and Chrome on a computer, and not with
  free or guest accounts. In other browsers the button is not there.
- Google Chat has no such address that we know of: copying is the way.
- This is a link and not an integration, and it is never called one.

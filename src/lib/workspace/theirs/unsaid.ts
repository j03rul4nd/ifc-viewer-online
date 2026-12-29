// Sentences that leave the noun out: "Open", "{{n}} closed", "Chosen on {{date}}". In a language
// with genders they agree with it all the same, so here it is said what each one speaks of.

const SAID: ReadonlyArray<readonly [terms: string, keys: string]> = [
  ['photo', `{{n}} was repeated/{{n}} were repeated
{{n}} taken out by hand/{{n}} taken out by hand
Does any of these show it?
Which way it looks: put as the one of another day, and of that one it was only supposed.
Turn this one until it looks at the same thing as the other one.
The one before, of {{day}}
The next one, of {{day}}
Put it back
Take it off
Put in its place
Move along the walk until you see it. With this, the others fall in their place.
Between this one and the next
Leave it so
Leave it empty if nobody knows it.
That was {{old}}; the one of today is {{label}}.
Is it the same?/Are they the same?
Yes, it is the same/Yes, they are the same
No, it is another one/No, they are others
Compare with the one before
Do not straighten it
Straighten it
Sharp cone: put by hand. Cone that fades: what the phone said. Ring: nobody knows which way it looks.
Put by hand
Bring them, each one to its place
Bringing them…
{{n}} does not say where it was taken. If it came through a chat, ask for the original/{{n}} do not say where they were taken. If they came through a chat, ask for the originals
Taken near
Uncover the last one
Frame it like the one of before
The one of before
Repeat it
Framed like another one that was already in its place
Leave it where the phone says
See the first one
Put it
See all of them
{{photos}}, the newest of {{day}}
Part them on the map
All of them were taken in the same place.
Nobody knows how exact the place of {{n}} of them is./Nobody knows how exact the place of {{n}} of them is.
None looks this way
The nearest of that day looks {{n}}.
There is none of that day.
See that one
Compared with
Press three points in both`],
  ['version', `what failed in it is no longer in this browser
{{name}}, checked with “{{rules}}”
Check it with the rules of now/Check them with the rules of now
{{label}}, the first one
It seems to follow {{option}}, which was put away on {{date}} because: «{{why}}».
It seems to follow {{option}}, which was put away on {{date}} when {{other}} was chosen.
It seems to follow {{option}}, which was put away on {{date}}. Nobody wrote why.
The next one of {{what}}
{{label}}. {{current}} is still the current version.
compared with {{before}}
It has to be compared again
What was kept of it is no longer in this browser
The first one that is left
All of it turned {{deg}}
All of it moved {{d}} m
From {{a}} to {{b}}
While it was the last one
Here, compared with {{label}}.
{{a}} compared with {{b}}
Published
{{label}}, deleted since
then {{label}}, deleted since
{{n}} % of the older one
Compared with {{label}}:
{{label}} came later and is accepted. There is nothing left to do with this one.
It was replaced
{{label}} was the published one. Nothing is published now.
The other one stands now, signed by {{name}}.
The other one stands now, signed by {{name}}: it is {{label}}.
It stands already.
Published by {{who}} on {{date}}.
{{label}} published
{{label}} withdrawn`],
  ['issue', `{{n}} accepted with its reason/{{n}} accepted with their reason
{{n}} overdue/{{n}} overdue
{{n}} said to be done/{{n}} said to be done
Take it to {{discipline}}
Fixed in {{label}}
Taken as fixed in {{label}}
Opened again in {{label}}
{{n}} was said to be done, and it is still there/{{n}} were said to be done, and they are still there
It looks fixed
Closed, and it is still there
{{n}} is closed, and it is still there/{{n}} are closed, and they are still there
Sent back to you
1 new
{{n}} new
says 1 is done
says {{n}} are done
Says it is done
Says it is not theirs
{{who}} said it was done in {{label}}. In {{now}} it is still there.
{{who}} says it is done ({{label}})
{{who}} says it is not theirs ({{label}})
{{n}} accepted/{{n}} accepted
{{n}} assigned/{{n}} assigned
{{who}} has it
Open
Resolved
Closed
is open now
are open now
was finished
were finished
To say how long they take, {{n}} finished ones are needed. There are {{m}}.
Opened
Finished
Look at it
Close it
Open it again
Leave it as it is
Assigned
Opened again
Assigned to {{who}}
It looks fixed: “{{title}}”
Nobody can tell if it is fixed: “{{title}}”
Nobody has it
It is closed, and it is not known since when: the file that brought it does not say it.
On this day it was still open.
On this day it was closed.
{{n}} open/{{n}} open
{{n}} closed/{{n}} closed
{{n}} new/{{n}} new
All of them: {{n}}
Deleted here, and in the file
They stay deleted, unless you tick them.
You deleted it on {{day}}.
{{who}} deleted it on {{day}}.
{{n}} deleted here/{{n}} deleted here
{{n}} that was deleted/{{n}} that were deleted
{{label}} cannot say whether it is fixed
Mark as resolved
Days to fix it
Fixed ones become resolved, and resolved ones that still fail open again. Closed ones are not touched.
Late: {{n}}
Overdue
Done, not shown here: {{n}}
closed: 'Closed ({n})
closedBy: 'Closed by {name}, {when}
Whoever sent you the link wrote it. IFC Viewer Online has not checked it.
You said it was done in {{v}}. In {{now}} it is still there.
It stays open until {{from}} closes it.
It stays open until whoever sent you this closes it.
{{who}} had it before and said
Still open.
Still open: somebody was working on it.
Closed.
Closed on {{date}} by {{who}}.
Closed on {{date}}.
Solved.
Solved on {{date}} by {{who}}.
Solved on {{date}}.
It was solved.
Who had it
Who had it: {{who}}
Ended: {{n}}
Still open: {{n}}
Closed since {{date}}: {{n}}
Closed: {{n}}
1 is new.
{{n}} are new.
Open: {{n}}
All of them are new.
It is new.
One of them.
Opened and still open: {{n}}
Opened again: {{n}}
opened again
Fixed
{{count}} open
{{count}} open_one`],
  ['option', `Made to stand again: it was decided by {{who}} on {{date}}.
Close it/Close them
Leave it/Leave them
put away
chosen: it is {{label}}
chosen
made from {{label}}
it came when {{label}} was the current one
Put away by {{who}} on {{date}}
Put away on {{date}}
Chosen by {{who}} on {{date}}
Chosen on {{date}}
Study it again
There are no others.
All of it has moved: this is besides that.
It can be undone while nothing is built on it.
See them side by side
The others are compared with it.
The others are measured against it.
See them
We keep the current one
{{current}} stays as the current one
Who draws it
Nobody has said who draws it
It is published.
Something was said to be built on it.
Somebody was asked to look at it.
Somebody was told about it.
This browser does not let us read what was done with it.
{{before}} will be the current one again
It had been decided on {{date}} by {{who}}, and it was made to stand again.
It had been decided on {{date}}, and it was made to stand again.
It came when {{label}} was the current one.
{{option}} was chosen on {{date}} by {{who}}.
{{option}} was chosen on {{date}}.
{{option}} was put away on {{date}} by {{who}}.
{{option}} was put away on {{date}}.`],
  ['issue task', `The next one is for {{day}}.
{{n}} come back: the next ones are written.
See the open thing/See the {{n}} open things
{{n}} things are of nobody
Accepted
Kept as a draft.
Who looks at it
“{{name}}” is told.
Ask for a look
“{{name}}” is accepted.
Accept it
Send it back
Nobody was asked to look: you decide it alone.
I look at it
“{{name}}” is closed.
Say what changes and ask for a look
Withdrawn
Approved
It is withdrawn. Is this finished?
{{who}} has {{n}} more now./{{who}} has {{n}} more now.
Mark as done
{{n}} is done./{{n}} are done.`],
  ['project', `Show archived ({{n}})
Archived. It stays here, out of the list.`],
  ['task', `Open {{what}}, to delete it there
To give it to somebody
handed in, to be looked at
{{who}} has it since {{day}}. Nobody else takes it.
I take it
Leave it free
accepted and done
Somebody took it a moment ago.
Handed in, to be looked at
Write a new one
The next one
The one before
See them all`],
]
export const UNSAID: ReadonlyMap<string, readonly string[]> = new Map(SAID.flatMap(([t, keys]) => keys.split('\n').map((k) => [k, t.split(' ')] as const)))

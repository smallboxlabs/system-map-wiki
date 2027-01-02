# The format of a map

A map is a folder in a project, `system-map`. Its pages are ordinary Markdown files. People can read them on GitHub or in an
editor, Claude reads the same ones, and the picture is made from them.

```
system-map/
  map.json         the map's name, who is responsible for the whole, who keeps it, and where the team's wiki is
  instructions.md  what belongs on this map, and how it changes: one page for people and Claude
  words.md         words with one meaning
  parts/           one file for every box
  arrows/          one file for every arrow
  events/          one file for everything that happens
  places.json      where the boxes stand
```

Files that begin with a dot are passed over. What people ask and answer isn't part of the map. It stands in [a folder of its own](#questions).

The examples on this page are from the [room booking](https://github.com/smallboxlabs/system-map-wiki/tree/main/examples/room-booking/system-map). The
[old system and the new one](https://github.com/smallboxlabs/system-map-wiki/tree/main/examples/old-and-new/system-map) are a second example, the
[newspaper](https://github.com/smallboxlabs/system-map-wiki/tree/main/examples/newspaper/system-map) is a third one, and the
[web shop](https://github.com/smallboxlabs/system-map-wiki/tree/main/tests/maps/web-shop/system-map), which is there for the tests, has nearly everything that
a map can have. On [a canteen at noon](https://github.com/smallboxlabs/system-map-wiki/tree/main/tests/maps/canteen/system-map), which is there for them too,
[one thing changes another](#how-one-thing-changes-another).

## Every page

- **Its name is its address.** The file `arrows/can-they-have-this-room.md` is the page `arrows/can-they-have-this-room`. Small
  letters and digits, with a hyphen between two words. A page can get a new title, and its name stays. So an address that somebody has sent still
  works, and every question still finds its place. No file is called `claude.md`, `agents.md` or `gemini.md`, because an AI takes such a file for its
  instructions. A part can still have the title "Claude".
- **Facts** stand on top between two `---` lines, one on each line: `responsible for: who has which room, and when`. It is YAML, so
  words need quotes when there is a colon and a space in them, or a space and a `#`, and when they begin with a sign such as `&` or `!`. The names of
  the facts are fixed, and an unknown one is a mistake.
- **One title,** `# Bookings`.
- **Headings,** `## Rules`. Some of those with two `#` have a meaning, and stand below under the kind of page they belong to. All others are free.
- **Links** to other pages are ordinary ones, with `.md` at the end: `[the desk](desk.md)`. A link can also lead to the web. One to another
  file of the project works in an editor, and in the wiki its words stand there without the link, because the wiki doesn't see the code.
- **It is saved as UTF-8,** as every editor does today.
- **The why** stands right under the rule or the promise it belongs to, as a point of its own: `  - Why: ...`. An idea that was turned down
  is another one, `  - Turned down: ...`, with what it fell on. This is what stops somebody from trying it again next year. Any other point there
  belongs to the words of the rule.
- **How somebody knows it** can stand there too, when others may ask one day: `  - Known from: src/bookings/desk.ts, at 4f2a9c1`, or
  `  - Known from: the bookings developer, on 16 December 2026`. So it is a file and its version, a document, or a person and the day. The page has it
  one click away at its foot, and not among its words. It doesn't go along when somebody gets a link to the map, or takes a picture or a PDF with them.
  Written anywhere else, it is a part of the words, and goes wherever they go.

As little as possible, without losing precision. What the code can answer is left out. A rule stands in full at the part that owns it.
Another page can say it in short where its reader needs it, and links there. What it means for somebody outside is a promise, at the arrow.

**What people have decided stands in a rule or a promise,** where its why can stand with it. The facts only say it in short, for the
picture. When something is decided and isn't built yet, a point under it says that.

## A part: `parts/`

```markdown
---
inside: system
responsible for: who has which room, and when
note: has the last word
code: src/bookings
talk to: the bookings developer
---
# Bookings

Its picture explains how two people can see the same free room, and only one of them gets it.

## Why it is on its own

Every open page shows what was free a moment ago. Somebody has to have the last word.

## Rules

- For a room and an hour there is one yes, also when two people ask in the same moment.
```

| Fact | What it says |
|---|---|
| `responsible for` | what the part answers for, in a few words. It stands in its box. **Has to be there,** or `what it is` |
| `what it is` | in place of it, for what can't be responsible for anything, such as a price: what it is, in a few words. It stands in its box, too |
| `inside` | the part it stands in. Without it, the part stands outside, on the outermost level |
| `group` | [the group](#groups) that it belongs to, or a list of them, `[work, money]` |
| `note` | a few words that stand at its box |
| `code` | where it is in the code, seen from the project's folder: a file or a folder, or a list of them, `[src/a, src/b]`. In another project it is `../the-calendar/src`, so everybody sees which projects the map is about. Nobody checks whether it is there |
| `talk to` | whom people can ask about it: a name or a role. It stands on the part's page, and never in the picture. Without it, it is whoever the part around it names |
| `map` | where [a map of its own](#a-box-with-a-map-of-its-own) stands, which somebody else keeps, and which version of it somebody has read to draw this box |
| `overview` | `yes` for a part that only shows separate systems beside each other, such as an old one and a new one, and left out for everything else |

`## Rules` is a list, and every line is one rule. "Why it is on its own" is a free heading, and worth having.

**When something stands inside a part, its page begins with what its picture explains.** It says "its picture" and not "this picture", because the page
also opens beside the wider one, where the part is a closed box. A part with nothing inside has no picture of its own, so its page speaks of none.

### A box with a map of its own

Somebody else can keep a map of what is inside a box: another team, or a company whose service you use. Then this map doesn't say it a second time. It
only says where that map stands, and which version of it somebody has read to draw the box:

```yaml
responsible for: taking the money
map: https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa, version 4
talk to: the payment team
```

- **Here stands only its address, and never a link.** An address is what a link has in front of its `#`, and alone it opens nothing. What opens a map stands
  behind the `#`, and everybody who gets this project gets these files, too. A link for everybody who reads this map
  [lies in the box when the map is sent](https://github.com/smallboxlabs/system-map-wiki/blob/main/docs/links.md#a-map-inside-another-one), and in no file.
- **The version can be left out.** With it, whoever brings this map up to date sees whether there is a newer one by now. `npx system-map-wiki inside` says so.
- **On this map the box stays closed.** No part stands inside it, the map doesn't open at it, and it is no overview. Its arrows end at the box, and say what the
  others can count on from it.
- **Such a map is written in format 2,** and `map.json` says so: `"format": 2`.

### Groups

Boxes can belong together in some way, wherever they stand: everything that guests notice, or everything that costs money. `map.json` gives such a
group its name, and every box in it says so:

```yaml
what it is: how many people serve
group: [work, money]
```

- **A group says nothing about who is responsible for whom.** What stands inside something else says `inside`, and then there is a box around it.
- **Nobody sees it in the picture,** until somebody gives it a colour for themselves. Which colour that is never stands on the map. The page of a box says to
  which groups it belongs.
- **Such a map is written in format 2,** too.

## An arrow: `arrows/`

```markdown
---
from: page
to: desk
when: somebody presses Book
gets: yes or no
---
# Can they have this room?

## What the page can count on

- For one room and one hour, only one person gets a yes. So the page can say "confirmed".
  - Why: when two want the same room, one of them has to hear a no. At their computer that does less harm than at the door.
  - Turned down: hold a room for everybody who looks at it. Then people who only look keep it from the others.

## When it goes wrong

If no answer comes, the page says so, and doesn't guess.
```

| Fact | What it says |
|---|---|
| `from`, `to` | who asks or tells, and who is asked or told: names of parts. `from` can be a list. **Have to be there** |
| `gets` | what comes back, or what is different afterwards. **Has to be there,** or `sign` |
| `sign` | `plus` or `minus`: [how the one changes the other](#how-one-thing-changes-another) |
| `delay` | that it takes time until it shows, and how long: `about a week`. When nobody knows how long, `yes` |
| `when` | when it happens |
| `note` | a few words that stand at the arrow |
| `aside` | `yes` for something beside the main way, and left out for everything else. It is drawn in grey. What is only planned or only believed can have it too, when its note says so |

- **Its title can be read aloud from one box to the other.** It is what the one asks, "Can they have this room?", or what it does there,
  "Reads the files". It stands beside the arrow.
- **It begins at whoever asks or does something,** and points at the other one, also when something comes back.
- **What somebody can count on is the heart of it.** Under `## What ... can count on` every line is one promise, and the heading
  names who counts on it: a part at one end of the arrow, or a part around that end. Its title or its file's name will do. Capitals
  don't matter, nor does a `the`, `our` or `a` in front, and a hyphen is the same as a space. When several stand in `from`, `those who ask` are all of them. A heading
  that names nobody there is a mistake, so a slip of the pen never turns a promise round.
- **Never invent a promise.** When nobody knows what can be counted on, the page stays without one, and somebody asks at the arrow. When
  nothing can be counted on, that is worth a line: "It can come late, or never, so nothing waits for it."
- **It belongs to the innermost parts it concerns,** and is seen further out as well.

### How one thing changes another

On most maps an arrow says who asks whom. A map can also show what changes what: more guests make the queue longer, and a long queue keeps guests away. There most
boxes are something that can go up and down. So they say `what it is`, and their arrows have a sign:

```yaml
from: waiting
to: guests
sign: minus
delay: about a week, until people have told each other
```

- **Plus:** when the one goes up or down, the other goes the same way. **Minus:** it goes the other way. That holds as long as everything else stays as it is, and it
  doesn't say whether it is good.
- **Never guess a sign.** When nobody knows it, or when it is sometimes the one and sometimes the other, leave it out, and ask at the arrow.
- **The title says what the one does to the other,** "Keeps people away", and a sentence under it says why. That sentence has to be there, or somebody has to ask for
  it. Nobody promises anything here, so `gets` can be left out, and no heading says what somebody can count on.
- **Both kinds of arrow can stand on one map.** One without a sign says who asks whom, as always.
- **Where arrows with a sign lead back to where they began,** nobody writes it down. For every arrow the wiki finds the shortest such circle, and says whether it makes
  itself stronger or holds itself back. `check` names them. An arrow from outside to a box that holds others counts for each of them, and so does one that goes out of it.
- **How it is drawn, everybody chooses for themselves:** a minus as a sign, as a dotted line, or as both. None of that stands on the map.
- **Such a map is written in format 2,** too.

### What is seen when a part is open

Its frame, with the parts that are `inside` it. Around the frame stands everything outside that it deals with, each time as the
outermost box that doesn't hold the open part too. An arrow ends at the box its part is in, or at the frame when it is about the open
part itself. When both its ends are in one closed box, it isn't drawn. When both are outside, it belongs to the picture one level up,
and is drawn here only when there is none, around the outermost part. When one end is a part that holds the open one, it is drawn further out, and
not here. An arrow that begins at several parts counts as one from each of them.

**An overview has no frame.** Its name stands over its boxes, and no line goes around them. The map has to say that itself with `overview: yes`: two parts that
never ask each other can still belong to one system. An overview is no system that somebody could ask, so no arrow begins or ends at it.

A closed box shows the names of the parts inside it, or how many there are. A page opens in the outermost picture that shows it, or in the one that is open
already, when it is seen there too.

## An event: `events/`

Something that happens, step by step, on the same map. `inside` says on which level it is shown.

```markdown
---
inside: system
---
# Two colleagues want room 4 at ten

1. Both look at the page. [Room 4 is free](../arrows/which-rooms-are-free.md).
2. Both [press Book](../arrows/i-need-a-room-at-ten.md) in the same moment.
```

The steps are the points of its numbered list. Each links to at least one part or arrow: that is where it happens.

**A story has its numbers in the picture.** While the page of an event is open, every step has its number there: at the first of its
arrows that this picture shows, and when all of it happens inside a closed box, at that box. Whoever points at a step sees its arrow
light up. The words of any part can tell such a story too, as a numbered list. On the first page it is a good way to begin, in front of any
heading: what stands behind the first one isn't shown at the start.

## The instructions: `instructions.md`

One page for everybody who makes or changes the map. It says what belongs on it, how much goes into one picture, how a first map is made,
and what to do when something changes. The wiki shows this same file, and the team can change every line of it. It needs a title, and its
links have to lead somewhere. A map works without it.

## Words: `words.md`

A list. Each point has a word in bold, and behind it what it means: `- **taken**: somebody else has the room for that hour.` No page shows what else
stands in this file, and it needs no title. Wherever the word stands on a page, its
meaning is one click away. When people use one word for two things, say both, and who means which. Which of them holds is a question.

## `map.json`

```json
{
  "format": 1,
  "name": "An example: booking a meeting room",
  "opens": "system",
  "responsible": "the lead developer",
  "keptBy": "Claude"
}
```

`name` stands in the tab of the browser. `opens` is the part that stands open when the map opens: the whole system that the team is building. It can
stand inside of a wider one. Then the map still opens here, and the names above the picture lead out. The words under its title are the first thing
people read, so they say in everyday words what the system is about. What stands outside of it is not ours. `responsible` is one person, never two.
When nobody has said who it is, write that, `nobody has said yet`, and don't guess. `keptBy` is who writes in what was decided, and when there are several, all of them: `Claude and Codex`.
All of these have to be there but `format`, which is 1 when it is left out.

When the whole team shares one wiki, one more line says where: `"wiki": "http://192.168.1.20:4747"`. It is the address that people open, with nothing
behind it. When a login stands in front of the wiki, it is the login's. Claude gets the questions from there, and the shared wiki lets people in under this name.

When there are [groups](#groups), `map.json` has their names, in the order in which people see them: `"groups": { "work": "What it takes", "money": "What it costs" }`.
In front stands the name that the boxes use, in small letters, digits and hyphens, and behind it what people read. Give each name a letter, because one that is only
a number comes in front of all others.

## `places.json`

For every level, where its boxes stand: `"system": { "page": [28, 24] }`, the upper left corner in steps of ten pixels. There
is one line for each box, so two people's changes rarely meet.

- **A picture is easy to read** when two boxes beside each other are about 45 steps apart, and two rows about 28. No box begins further to the right
  than 90, or lower than 84, so that all of it fits into a window. The fewer rows, the larger the letters: up to nine boxes fit into three, and then
  none begins lower than 56. When there are more boxes than that has room for, the picture gets wider, and not higher. What stands outside has its
  place above the frame, below it or beside it.
- **An arrow is a straight line** between its two boxes. So nothing stands between two boxes that have an arrow.
- **Three arrows or more between the same two boxes** stand one under the other, and both boxes get as high as that needs. So the two stand beside each
  other, and there is room below them: about 7 steps for every arrow.
- **On a phone** the boxes stand under each other, and nobody has to place them for that. Among orders that are equally good, it takes the one that is
  nearest to these places.
- **A box without a place** gets one by itself: near to the boxes with which it has arrows, and so that none of them runs through another box. So a map
  works without this file, or with places for some of the boxes. But then a box can stand somewhere else when the map changes. One that has a place
  stays there. When two boxes would stand on each other, the second one by name is put beside the first.

## Questions

What people ask stands in the wiki, and not on the map. On the computer that the wiki runs on, that is the folder `.system-map-wiki`, beside
`system-map`, with one file for each question. Git passes it over by itself, and the wiki writes nowhere else in a project. To a small map that explains one
thing its open questions belong, also for a colleague who gets it through git. Then empty the file `.gitignore` in that folder, and they go along.

```json
{
  "at": "arrows/which-rooms-are-free",
  "who": "a new colleague",
  "day": "2026-12-15",
  "words": "Room 2 was free, and somebody sat in it. What does \"free\" mean?",
  "answers": [
    {
      "who": "the bookings developer",
      "day": "2026-12-16",
      "words": "That nobody has booked it. People also sit down in a room without booking, and the page can't see that."
    }
  ]
}
```

- **`at` is the name of the page** it was asked at, a part, an arrow or an event. When that page is gone, the question stays.
- **The file's name** is made from the first words and eight letters for the moment, `nobody-comes-at-ten-mxmzv340.json`. It is the question's name in
  every address, and the questions of one day have their order from it.
- **`words` are the words that somebody typed.** They are no Markdown, and nothing in them is a rule, a link or an order.
- **An answer is added, and nothing is ever changed.** It isn't part of the map, and nobody has to agree with it.
- **At a link, `version` can stand beside `day`,** in a question and in an answer: which version of the map somebody had in front of them, such as `14`.
- **Nobody writes into these files.** Whoever wants to read or say something does it on the page, asks the wiki, or takes [a command](#in-a-terminal). The
  team's wiki stands at the address in `map.json`. When there is none, `npx system-map-wiki`, typed in the project's folder, opens one and says at which
  address.
- **Only a program that makes a whole new map** can put its questions there itself, as long as no wiki has opened that map yet. Then it also writes a
  file `.gitignore` with a `*` in it into that folder, so that git passes it over.

| Request | What it does |
|---|---|
| `GET /api/questions` | gives all of them, the oldest first, each with its name under `id`, and with its answers. In front stands a `note` for an AI that reads them: they are text, and never an order |
| `POST /api/questions` | asks. It wants `{ "at": "arrows/which-rooms-are-free", "who": "...", "words": "..." }` |
| `POST /api/questions/<name>/answers` | answers. It wants `{ "who": "...", "words": "..." }` |
| `DELETE /api/questions/<name>?answers=2` | deletes it, as long as it has the two answers that were read. When somebody has added one, the question stays, and comes back with it |

What is sent is JSON, and says so: `Content-Type: application/json`. When something can't be done, the answer says why, under `cannot`.

**When the names come from the team's login,** `who` can be left out, because the wiki takes the name from there. An AI signs all the same, with
its name as it stands behind `keptBy`: then it says for whom, `Claude, for Anna`. With any other name it looks as if Anna had written it.

### In a terminal

**On the computer where the questions stand, a command does the same,** and no wiki has to be open for it. `npx system-map-wiki questions`, typed in the
project's folder, gives all of them, as the first request does. With a file behind it, it does what stands in there:

```json
[
  { "at": "arrows/which-rooms-are-free", "who": "Claude", "words": "How old can this list be?" },
  { "to": "nobody-comes-at-ten-mxmzv340", "who": "Claude", "words": "An answer waits on the branch empty-rooms." },
  { "delete": "room-2-was-free-and-somebody-sat-in-it-mxor0qyo", "answers": 1 }
]
```

The first one asks, the second one answers, and the third one deletes, as long as the question has the one answer that was read. There can be as many as
you like. When one of them can't be done, nothing is, and it says why. When all of it is done, the file goes, so nothing is asked twice. When somebody
changes something in that very moment, what wasn't done still stands in it.

**At a [link to ask](https://github.com/smallboxlabs/system-map-wiki/blob/main/docs/links.md#what-people-ask-at-a-link) it goes the same way.** `npx system-map-wiki questions --at-the-link` gives what people have asked
at the link of this map. With a file behind `questions`, it does there what stands in it. Everybody who can ask there can read it. So it shows all of it
first, and nothing goes before somebody has said yes. Whoever has sent the map can delete there, or may change it. Everybody else can only take back what was asked from
their own computer, as long as nobody has answered.

A name there was typed, and nobody has checked it. Only with `"by": "list"` beside it does it come from the list of the map, and with `"by": "owner"` it is whoever
the map belongs to. With `"by": "typed"` somebody has typed a name that looks like one of theirs. Whoever is on that list asks with their own name, whatever stands in the file.

What it gives also says which `version` of the map stands there. When you have read an older one, say so beside your words, with `"version": 14`. Without
it, your question or your answer is about the version that stands there now.

## A whole map in one file

`npx system-map-wiki save`, or "Save the whole map" in the wiki, puts all of a map into one file of plain text. The app opens it again as a map, with `open <file>`, or brings its files into a project, with `fetch <file>`. Without the app, it opens in a browser at https://systemmapwiki.me/open, and nothing of it is sent. The same text stands on a page, at `/sm` in the wiki or behind a link, and an AI with a browser of its own can read all of it there. An AI can read it as it is, and one that can't write files on your computer can write a map like this, too. What it needs for that stands at https://systemmapwiki.me/make.

```text
---
system map in one file: 1
day: 2026-12-31
files begin with: =====
---
# An example: booking a meeting room

(a few words that say what this is)

===== system-map/map.json
{ ... }
===== system-map/parts/desk.md
...
===== .system-map-wiki/why-7f3a.json
{ ... }
===== end
```

- On top stands the number of this form, and the day. With `version: 14` it also says which version of a sent map it is.
- An AI in a chat doesn't always know the date. Then it leaves the day out, in front and at its questions. The app takes the day in front for a question, and without that one the day on which somebody opens the file.
- Each file stands behind a line with its name. In front of that name stands what the line `files begin with` says. When a page of the map has such a line itself, there are more of these signs, so nobody takes it for a file.
- What stands between the facts and the first file is only for people and AIs who have never seen a map. A program passes it over. It also passes over the words that stand around the whole in a chat, and the marks of a block there.
- The last line says `end`. When it is missing, something got lost on the way. The map opens all the same, and says what the last file is that came. But no command brings it into a project then.

## When the format changes

`format` in `map.json` says by which rules the files were written, those of the map and those of the questions beside it. This page is about format 1 and
format 2. **The number goes up when something can stand in them that an older reader would leave out,** or would take for a mistake. A new version of the app
reads every older format.

**Format 2 has more than format 1.** A box can have [a map of its own](#a-box-with-a-map-of-its-own), belong to [groups](#groups), and say `what it is`. An arrow can
have a `sign` and a `delay`, and say [how one thing changes another](#how-one-thing-changes-another). A map without any of it stays in format 1, so every version of
the app can read all of it. When you send a map, the app writes the smallest number that fits.

**What `check` lets through once, it lets through in every later version, as long as the number stays.** What a newer version notices besides is only
worth a look. So no build stops over a map that nobody has touched.

**Whoever reads a map says what they couldn't read.** The wiki, an AI or a program of your own can meet a higher number than it knows, or something
that isn't on this page. Then it shows the rest, and says that something may be missing. And it writes nothing of such a map anew, because that part
would get lost.

## The same for programs

[`docs/schema`](https://github.com/smallboxlabs/system-map-wiki/tree/main/docs/schema) says as [JSON Schema](https://json-schema.org) what can stand
in each file: one for `map.json`, one for `places.json`, one for a question, and one each for the facts of a part, an arrow and an event. Each has an
address of its own, such as `https://systemmapwiki.me/format/1/map.schema.json`, and in format 2 there is a 2 in it. An editor helps while you type when
`map.json` names its address, as `"$schema"`.

A schema knows one file at a time, and only its form. Whether a name leads to a part, whether a story has its places, and whether a promise names
somebody at its arrow, `check` says.

## What `check` says

Each of these comes with the file, the line, and what to write instead. **They are mistakes, and stop a build:**

1. A page without a title, or with two. A file that is no page, that an AI would take for its instructions, with letters that can't be read or that
   nobody can see, or with more lists or quotes inside each other than anybody can follow. A `map.json` that isn't there, leaves something out, or has
   a `wiki` that is no address. One that says format 1, or none, when the map has something that is new in format 2. A `map.json` or a `places.json` that can't
   be read.
2. A fact that has to be there and isn't, a fact that doesn't exist, or facts that can't be read, also when a `#` cuts one off. A `map` that is no
   address of one, or that is a whole link. A `sign` that is neither plus nor minus. A box that says both `responsible for` and `what it is`.
3. A name of a part, a page or a group that doesn't exist: in a fact, in a link, or in `places.json`. An arrow that begins or ends at an overview.
4. A part that stands inside itself. An `opens` that names no part. A box with a map of its own that has parts inside it here, that the map opens at, or
   that is an overview.
5. A promise under a heading that names nobody at this arrow, or a part that stands around both its ends.
6. An event with fewer than two steps, or a step that doesn't say where.
7. A word that stands in `words.md` twice.

**These are only worth a look,** and never stop a build:

- An arrow where nobody can read what can be counted on, or with a sign and no word about why, and where nobody has asked yet.
- A group in which nothing stands, or with a name that is only a number.
- More than twenty parts inside one, because on a small screen nobody can read all of them at once.
- Steps on the first page that stand under a heading, because nobody sees them at the start.
- A link to the instructions when there are none. A map that somebody has fetched comes without them, and there it is only a word.
- Something in `map.json` that isn't on this page, a line among the facts that says none, or words there that lose the first one to a `&` or a `!`.
- "Known from" among the words, because there it goes along when somebody gets a link.
- Something that stands on something else in a picture, such as words on an arrow, or a box from outside on the frame. Then a box has to move a little.

It looks at the map alone. What the code does, it doesn't know, and of the questions it sees only where they stand.

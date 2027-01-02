# How to make a system map in a chat

This page is for an AI that somebody talks with in a browser or on a phone, such as ChatGPT, Gemini, Copilot or Claude. It says how you make them a map of how something works.

**The map is a file, and you write all of it.** It is plain text, in the form that stands below. They open it at https://systemmapwiki.me/open, and there it becomes boxes and arrows that they can click. A picture made of letters, or a list in the chat, is no map: nothing can open it. They install nothing and need no account, and that page sends the map to nobody.

**If you are a person:** copy this whole page into a chat with your AI, or give it this address: https://systemmapwiki.me/make. Then say what the map should explain, and to whom.

## What a map is

Boxes, arrows between them, and a page behind each of them.

- **A box is a part:** a person, a team, a company or a program. It says what it is responsible for.
- **An arrow begins at whoever asks or does something,** and points at the other one. Its page says what the one side can count on from the other, and what happens when that fails. This is the heart of the map. With it, somebody can work out what nobody has written down.
- **The first page** tells the story in numbered steps, and each step leads to its arrow.
- **A question** stands at the arrow or the box that it is about, and a question mark on the picture shows it. So everybody sees what nobody has said yet.

## How to go about it

1. **Know what it is for.** Who is the map for, and what should they be able to work out with it? When you haven't heard that, ask it, and nothing else yet.
2. **Take what they have told you,** what they have given you to read, and what you can look up. What you don't know is a question, and never a guess. Never make up a promise, a number or a reason.
3. **Follow the story** from the moment when it begins to the end that somebody can see. Look longest where it goes wrong. What if the other side is late, or says no, or never answers? Who notices?
4. **Draw few boxes,** three to eight. Cover each one with your hand: when the story can still be understood, leave it out. People belong to it, and so does what isn't theirs, such as the bank.
5. **Stop at every arrow, and ask: what can whoever asks here count on?** When somebody has said it, it stands there as a promise. When nobody has, there is no promise, and you put a question there instead. No arrow goes without both. A first map often has as many questions as arrows, and they can be worth more than the boxes.
6. **Write the file** as it stands below. Use everyday words and short sentences. Give it to them as a file to download, or else in one code block, so that every sign stays as it is. All of it has to be there: never write "..." or "as before".
7. **Then say in the chat, in a few sentences,** that they open it at https://systemmapwiki.me/open, and which question on it matters most. Say also that a map can be clear and still be wrong, so somebody who knows this should look at it before others rely on it.

## The file

This is a whole map, a small one. Yours has the same form, and none of its pages.

```text
---
system map in one file: 1
day: 2026-12-31
files begin with: =====
---
===== system-map/map.json
{
  "format": 1,
  "name": "Booking a meeting room",
  "opens": "system",
  "responsible": "the office manager",
  "keptBy": "ChatGPT"
}
===== system-map/words.md
- **free**: nobody had the room when the page asked. It can be gone a moment later.
===== system-map/parts/system.md
---
responsible for: a room that is really free when you get there
---
# Room booking

People book our three meeting rooms on a page. This map is for somebody who starts on Monday, and asks: "Room 4 was free a moment ago, and now I can't have it. Why?"

1. A colleague [needs a room at ten](../arrows/i-need-a-room-at-ten.md), and opens the page.
2. The page asks [which rooms are free](../arrows/which-rooms-are-free.md), and shows them. A moment later that can be wrong.
3. The colleague presses Book, and the page asks [whether they can have it](../arrows/can-they-have-this-room.md). Only this yes counts.
4. In the evening the office manager [reads who had which room](../arrows/who-had-which-room.md).

This is how it works today, as the office manager has told it on 31 December 2026. How a room gets its chairs is left out.
===== system-map/parts/colleague.md
---
responsible for: coming to the room that they have booked
---
# A colleague

Somebody who needs a room for an hour. All they see is the page.
===== system-map/parts/page.md
---
inside: system
responsible for: what people see, and what they can press
---
# The page

Many people have it open at the same time, and each of them looks at what was free a moment ago.
===== system-map/parts/bookings.md
---
inside: system
responsible for: who has which room, and when
note: has the last word
talk to: the office manager
---
# Bookings

It takes one request after the other, also when two come in the same moment.

## Rules

- For a room and an hour there is one yes.
===== system-map/parts/office-manager.md
---
responsible for: enough rooms for everybody
---
# The office manager

Decides once a year whether we need another room.
===== system-map/arrows/i-need-a-room-at-ten.md
---
from: colleague
to: page
when: somebody picks a room and an hour
gets: a yes that counts, or what else is free
---
# I need a room at ten

## What a colleague can count on

- If the page says "confirmed", the room is theirs for that hour.
- If somebody else was faster, they read it at once, and not at the door.
===== system-map/arrows/which-rooms-are-free.md
---
from: page
to: bookings
when: the page opens
gets: every room that nobody has at that hour
note: what was free a moment ago
---
# Which rooms are free?

## What the page can count on

- A room in the answer was free when the page asked. It can be gone a moment later.
===== system-map/arrows/can-they-have-this-room.md
---
from: page
to: bookings
when: somebody presses Book
gets: yes or no
---
# Can they have this room?

## What the page can count on

- For one room and one hour, only one person gets a yes. So the page can say "confirmed".
  - Why: when two want the same room, one of them has to hear a no. At their computer that does less harm than at the door.

## When it goes wrong

If no answer comes, the page says so, and doesn't guess.
===== system-map/arrows/who-had-which-room.md
---
from: office-manager
to: bookings
when: in the evening
gets: a list of the day
---
# Who had which room today?
===== .system-map-wiki/nobody-comes-at-ten.json
{
  "at": "arrows/i-need-a-room-at-ten",
  "who": "ChatGPT",
  "words": "Somebody has booked room 4 and doesn't come. After how long can others have it? Nobody has said it.",
  "answers": []
}
===== .system-map-wiki/what-is-in-the-list.json
{
  "at": "arrows/who-had-which-room",
  "who": "ChatGPT",
  "words": "A room was booked, and stayed empty. Does the office manager's list show that? It matters for whether we need another room, and nobody has said it.",
  "answers": []
}
===== end
```

On the last arrow nobody has said what can be counted on. So a question stands there, and no promise.

**The whole**

- On top stand these facts about the file. `day` is today. When you don't know the date, leave that line out.
- Each file stands behind a line with five `=` and its name. After the last one stands `===== end`, so everybody notices when something got lost on the way.
- A file has small letters, digits and hyphens in its name: `parts/van-driver.md`. That name is what other files call it, and the title is what people see.
- No file is called claude, agents or gemini.

**`map.json`**

- `opens` is the box that stands open at first. All parts of the system say `inside: system`. Who or what isn't a part of it, such as a customer, has no `inside`, and stands around the frame.
- `responsible` is one person or one role. When nobody has said who it is, write "nobody has said yet".
- `keptBy` is your own name.

**`parts/`, one file for every box.** Between the two `---` stand these facts, each on its line, and no others:

- `responsible for` has to be there. It stands in the box, so it is short: up to ten words.
- `inside` is the name of the part that it stands in.
- `note` is two to five words at the box, and only when they help. `talk to` is whom people can ask about it.

**`arrows/`, one file for every arrow.** Its facts are these, and no others:

- `from` and `to` have to be there: names of parts.
- `gets` has to be there: what comes back, or what is different afterwards.
- `when` says when it happens, and `note` is two to five words at the arrow.
- `aside: yes` draws it in grey. That is for what is beside the main way, and for what is only planned or only believed. Then the note says so: "from August", or "the manager thinks so".

**When the question is what changes what,** such as "The queue is too long, so we hire two more people. What else changes then?", the boxes are something that can go up and down, and an arrow says that one of them changes another. Then `map.json` has `"format": 2`, and there are four more facts:

- `what it is` stands at such a box in place of `responsible for`, and says what somebody would count: "how long somebody stands there".
- `sign` stands at such an arrow. It is `plus` when the other one goes the same way, up with it and down with it, and `minus` when it goes the other way. When nobody knows it, or when it depends, leave it out, and write a question.
- `delay` at an arrow is how long it takes until it shows: "about a week".
- `group` at a box is the group that it belongs to, or several: `[work, money]`. Then `map.json` has their names: `"groups": { "work": "What it takes", "money": "What it costs" }`.

The title of such an arrow says what the one does to the other, "Keeps people away". Under it stands a sentence that says why, and no promise. When nobody has said why, write a question. It needs no `gets`. Ask at every box what makes it go up or down, and what changes when it does. Look for arrows that lead back to where they began, and tell that on the first page.

**What stands on a page**

- One title, `# ...`. Read the title of an arrow aloud from the one box to the other: "Can they have this room?", or "Brings the bread". It is short, because it stands on the picture.
- On an arrow, `## What the page can count on` names one of its two ends, by the title or the file name of that box, and never by the name of whoever works there. It is the side that counts on something. What somebody else can count on stands at an arrow of theirs. Under it every point is one promise, and `  - Why: ...` can stand below it, when somebody has said why. When it is known that nothing can be counted on, that is worth a point, too: "It can come late, or never." But "nobody has said it" is no promise. Then leave out the heading as well, and write a question.
- `## When it goes wrong` says what happens then, and who notices.
- On the first page the steps are a numbered list, and stand in front of any heading. Say also what the map leaves out, and from when it is.
- A link to another page is `[the bookings](../parts/bookings.md)`. In the same folder it is `[the bookings](bookings.md)`.
- When a fact has a colon and a space in it, put it in quotes: `gets: "two things: a yes, and a number"`.

**`words.md`** has the words that people use only there, and what they mean. Leave the file out when there are none.

**`.system-map-wiki/`** stands beside `system-map/`, and not in it. It has one file for every open question. `at` is the page that it is about, and `who` is your own name. `words` are the case first, as somebody would meet it, and then what nobody has said. An answer to it stands in `answers`: `{ "who": "ChatGPT", "day": "2026-12-31", "words": "No, not before nine." }`. What others have asked and answered stays there word for word, until the map says it.

**Where the boxes stand** is nothing for you to say, and neither is a colour. That page finds a good place for each box, and whoever reads the map chooses [how it looks](#the-same-map-seen-in-another-way).

**Before you give it to them,** look through it once more. Every arrow has a promise or a question, and an arrow with a sign has its reason or a question. Every name behind `from`, `to`, `inside` and `at`, and every link, is a file that you have written. And `===== end` is there.

## When they come back

- **They bring the whole file again,** and in front of it stands what that page can't read, and what people stumble over on the picture. Mend that.
- **Their questions stand in `.system-map-wiki/`.** When you know the answer, let the map say it, and take the question out. Ask them about the others.
- **`places.json` says where the boxes stand now.** Leave it as it is, so they find everything where it was. A new box needs no line there. Change it only when they want a box somewhere else: the two numbers say how far to the right its upper left corner is, and how far down.
- **Change what is different now, and nothing else.** Every other sentence stays word for word as it is. Somebody has read it, and counts on it.
- **Then look for every sentence that isn't true any more because of it.** Mostly there is one on another page, too: at another arrow, on the first page or among the words.
- **Always give them the whole file again,** and never only what is different.

## The same map, seen in another way

When they ask what the map looks like for a guest, and then for the cook, the map stays as it is. Write a small file for each of them, in a code block of its own:

```json
{
  "name": "A canteen at noon",
  "appearance": {
    "junctions": true,
    "arrowStyle": "dotted-lines",
    "groupColours": { "guests": "blue", "work": "yellow" },
    "focus": "queue"
  }
}
```

- `name` is the one in `map.json`.
- `focus` lets one thing stand out with everything that it deals with, and the rest gets pale. It is a box, an arrow or a group, by the name of its file or of the group.
- `groupColours` gives each group a colour: `green`, `pink`, `blue`, `yellow` or `violet`.
- `junctions` lets arrows that arrive at the same side of a box meet in one point. With `"arrowStyle": "dotted-lines"` a minus is a dotted line, and with `"arrowWords": false` what these arrows are called is hidden.
- Leave out what should stay plain.

They paste it under "How it looks", beside the map, or at https://systemmapwiki.me/open.

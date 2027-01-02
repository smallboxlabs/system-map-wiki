---
inside: wiki
responsible for: the one door, for the page and for Claude
code: src/server
---
# Server

## Why it is on its own

The questions stand in one place, and everybody who has the wiki open comes to them through one door. So it is settled in one place who gets in, and under which name they write.

## Rules

- It listens on this computer only, until somebody shares the wiki. Then everybody who can reach this computer can read, ask, answer and delete.
- It has no login of its own, and keeps no passwords. A team that wants a login puts its own in front, and the wiki works the same.
  - Why: a team on its own network often needs none. And a team that wants one has one already.
  - Turned down: a wiki that doesn't start for a team without a login. The simplest case would have been the hardest one.
- A name is what somebody types, and nobody checks it. When the team's login says who somebody is, the wiki can take the name from there. Then nobody can write under another one, and nothing gets in without a name.
  - Why: the login knows the name already. Otherwise whoever is signed in as Ben could write as Anna.
  - Turned down: take names from a login on another computer too. Somebody could go around that one, and claim any name.
- What Claude writes for somebody who is signed in has both names on it: "Claude, for Anna".
- A strange web page gets nothing here. So the server looks at the address that was asked, and at the page the request comes from.
- Which address opens the map inside a box, the server asks [whoever has started it](../arrows/open-the-wiki.md). On your own computer that map opens with your own place there, and when you have none, with the link that lies in the box. In a wiki that others can open, only that link counts.
  - Why: the server runs with the key of whoever has started it. Otherwise everybody would get in as that person.
- When somebody wants to share the map, it tells whoever has started it, and sends nothing itself. In a wiki that others can open, nobody can do that.
  - Why: the map would go with the key of whoever has started the wiki, and belong to that person.
- A map that somebody has sent, and that you have opened with the app, opens the ones inside it with the app, too, and not with the page of the hub.
- It keeps nothing in mind that isn't on the disk. Started again, it knows the same.
- Claude uses the same addresses as the page. On the computer where the questions stand, a command also writes them without the server, and [what keeps them](../arrows/keep-this.md) sees to it that nobody writes over anybody.
- The window with somebody's spare key is no part of the wiki. It has [a door of its own](../arrows/open-the-wiki.md), for one visit, and the wiki's door knows nothing of it.

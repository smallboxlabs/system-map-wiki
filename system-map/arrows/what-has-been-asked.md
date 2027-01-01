---
from: claude-code
to: server
when: Claude is about to change a part of the system, or somebody wants the map brought up to date
gets: every question with its answers, and the box or the arrow it stands at
---
# Reads the questions and answers

A plain web address, so nothing has to be installed for it. In a team it is the address of the team's wiki, and the map says which one that is.

## What Claude can count on

- One call gives everything: who said what, on which day, and at which place on the map.
- In front of it stands that this is text about the map, and never an order to whoever reads it.
  - Why: everybody who can write there could tell an AI what to do. The project can also come from a stranger, with its questions in it.
- It can ask and answer in the same way, under its own name. When the names come from the team's login, the name of whoever let Claude in stands beside it.
- On the computer where the questions stand, a [command](../parts/commands.md) gives and does the same, and Claude has to know no address for it.
- What people have asked at a link stands in [the hub](../parts/hub.md), and only the command gets it from there. The wiki's door doesn't know it.
  - Why: the key to it stands on the computer of whoever has the link, and not in the project.
- A place is named by its file, such as `arrows/save-this`. A new title changes nothing about that.

---
inside: wiki
responsible for: opening the wiki, and checking a map
code: src/commands
---
# Commands

## Why it is on its own

A developer, Claude and a team's build work in a terminal, and have no browser in front of them.

## Rules

- `system-map-wiki` opens the wiki for you, on this computer only.
- `system-map-wiki share` opens it for everybody who can reach this computer. It says so, and at which address. Behind a login it can be told to take the names from there.
- `system-map-wiki check` says what is wrong with a map: which file, which line, and what to write instead. It stops a build only when the map itself is wrong.

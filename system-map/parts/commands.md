---
inside: wiki
responsible for: opening the wiki, checking a map, and getting a link
code: src/commands
---
# Commands

## Why it is on its own

A developer, Claude and a team's build work in a terminal, and have no browser in front of them.

## Rules

- `npx system-map-wiki` opens the wiki for you, on this computer only. Where there is no map yet, it opens a copy of this one, the app's own. You can try everything there, and what you write is gone when you close it.
  - Why: whoever types it for the first time has no map yet, and wants to see one.
- `npx system-map-wiki init` brings a project the one folder that Claude needs. It shows the files first, writes them after a yes, and never writes over a file.
- `npx system-map-wiki share` opens it for everybody who can reach this computer. It says so, and at which address. Behind a login it can be told to take the names from there.
- `npx system-map-wiki check` says what is wrong with a map: which file, which line, and what to write instead. It also says what stands on something else in a picture. It stops a build only when the map itself is wrong.
- `npx system-map-wiki link` gives you a [link](links.md) to this map, for somebody who can't open the wiki. It says what would go, and who is named in it, and sends nothing before a yes. The next time, the same link gets the new version.
- `links` shows what you have sent, each with its short name, and without the links. `links` and a short name shows that one link.
  - Why: an AI that helps you can look for a map there, and never gets the keys to all of them.
- `take-back` takes a map away, and `fetch` brings its files into a folder again, also on another computer of yours. When something else stands in the hub than what you have sent last, or when nobody can tell, `fetch` says so first. It brings no map that a newer version of this app has sent, because something of it would get lost.
- When the map in a folder has another name than the one that it would replace or take back, a yes behind the command isn't enough. You read both names, and say which one you mean.
  - Why: a folder can be a copy, or come from somebody else, and say that a map of yours is its own.
- `open` asks for a link that somebody has sent you, and opens it on this computer, without the hub's page.
  - Why it asks: a command line is no place for a key. Other programs on this computer can read it there, and it stays in the list of what was typed.

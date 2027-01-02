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
- `npx system-map-wiki init` brings a project the one folder that Claude needs, and with `--codex` behind it the one that Codex needs. It shows the files first, writes them after a yes, and never writes over a file.
- `npx system-map-wiki add-on` gives Claude Code [the add-on](claude-code.md), or its newest version. Claude Code does that itself, with its own commands. With `--codex` behind it, Codex gets it in the same way. When the one you mean isn't there, or something else is missing, you read what to do.
  - Why it asks nothing first: whoever types it wants just that. A few others start a program, too: `links --open`, `me`, `open` with an invitation, and the button Share start your browser, and `--copy` starts the one that fills your clipboard.
- `npx system-map-wiki share` opens it for everybody who can reach this computer. It says so, and at which address. Behind a login it can be told to take the names from there.
- `npx system-map-wiki check` says what is wrong with a map: which file, which line, and what to write instead. It also says what stands on something else in a picture. It stops a build only when the map itself is wrong.
- `npx system-map-wiki questions` gives everything that has been asked and answered on this computer. With a file behind it, it asks, answers and deletes what stands in there, all of it or nothing. An open page follows, and no wiki has to be open. When the map says that the team has a wiki of its own, the questions stand there, and the command only says where.
  - Why: Claude can do the same through [the wiki's door](../arrows/what-has-been-asked.md). But then somebody has to allow every single call, and a rule that allows them all would allow much more.
- `npx system-map-wiki link` gives you a [link](links.md) to this map, for somebody who can't open the wiki. It says what would go, and who is named in it, and sends nothing before a yes. While it waits for that, you can open the page as they will see it. `link --look` opens that page and sends nothing. The next time, the same link gets the new version.
- A yes counts for what somebody has been shown. When Claude has shown it to you, the line for after your yes says which map that was. When something is different by then, nothing goes, and it is shown anew.
  - Why: until somebody answers, a colleague can have changed the map, or asked something in it.
- On a computer where no key of yours stands yet, `link` says before your yes that it would make one there, and what hangs on it. `open` says so too, when an invitation would make your first key.
  - Why: somebody else's computer, or one in the cloud, can be gone afterwards, and the key with it. Then you can't change that map any more, or take it back.
- An older folder never takes the place of a newer version. When somebody has sent the map again since, nothing goes, and you read how to bring that version here. When everything of it stands in this folder, too, `link --after 15` says so. Is there a version 16 by then, nothing goes again. Only `--instead-of` holds nothing back. That is for a build, which sends what the main branch says, whatever stands there.
  - Why: otherwise the last one wins, and nobody notices what is gone.
  - When the line breaks while a version goes, this folder still knows its own one the next time, and nothing holds it back.
- The questions go along, because what nobody has decided belongs to understanding a map. Who has asked, and what people have answered, stays here until you say otherwise. Then the page shows how many answers there are, and that they were left out.
  - Why: a talk has names in it, and things that somebody said only to their team.
- `link --to-try` lets everybody who opens the map ask and answer there, each [on their own page](browser.md). Nobody else sees it, and you don't get it either. The [instructions](../instructions.md) go along then.
  - Why: whoever tries a map wants to see how one is made and kept, too.
- When somebody presses Share in the wiki on their own computer, a window for them alone does what `link` does, and shows the two usual links. What they read there are the same sentences. Their click is the yes, and it counts for what they have seen: when something is different by then, nothing goes, and they see it anew.
  - Why: whoever reads a map in a browser may never have typed a command.
  - When the map here has another name than the one that was sent from this folder, the window shows no link, and makes none, until they have sent this one.
  - Why: whoever copies a folder to begin another map has the address of the first one there, too. They would give somebody the wrong map.
- `links` shows what you have sent, and the maps at which others have let you in, each with its short name, and without the links. It also says in which folder of this computer the files of each one stand, when its wiki was opened there once. `links` and a short name shows the links to that map, each with its name and what people can do with it. At a map of somebody else those are the ones that you have made, unless you look after its list.
  - When somebody has sent a newer version since you have sent yours, it says so, and how that one comes to you when this project has an older one.
  - Why: an AI that helps you can look for a map there, and never gets the keys to all of them.
- `links --open` and a short name opens that map in your browser, and `links --copy` puts a link to it into your clipboard. Neither of them shows the link. `links --json` gives the list to another program, also without the links. It says at which address each map stands, and that opens nothing.
  - Why: a menu can do all of it with these, and never has a key in its hands.
- With `--to-ask` behind it, `links` gives or copies the usual link with which people can also ask. With `--new` and a name it makes one more, for one person or one group, and with `--until` that one has a last day. With `--end` and a name one link ends, after a yes. What was asked with it stays, or goes along when you say so.
  - Why names: only you see them, and whoever looks after the list of that map. They say later which one to end.
- `inside` says which boxes of this map have [a map of their own](map.md), which version stands there now, and who can look inside. With a box behind it, it puts [a link](links.md) into that box: one only to read with `--to-read`, one with which people can also ask with `--to-ask`, or one that somebody has given you with `--with-a-link`. `--without-a-link` takes it out. Each of them waits for a yes.
  - Who could look inside from then on, you read before that yes. You read it again whenever you send the outer map, get a link to it, or invite somebody there.
  - Why each time: whoever lets somebody in at one map lets them in at the other, too, and could have forgotten that.
  - A link that was made for a box ends when it lies there no more: when you take it out, when the box leads somewhere else, or when you take the outer map back. One that somebody has given you goes on.
  - Whoever has gone from the outer map can have kept the link in the box. You read that when you take them off the list, or end their link, and also how to put another one in.
- `people` and a short name shows who is on the list of that map. Behind it you invite somebody, say what they can do, take them off, let them in again when they have lost their key, or give them the map. An invitation is shown, or it goes into your clipboard. Whatever else changes there waits for a yes.
- `me` opens a window for you alone in your browser. It shows your spare key until you have written it down, and makes another one when somebody has seen it, or when you can't find it. There you connect a phone, or another browser, and see which ones are connected. And there you lock out a computer that you have lost, and let in a new one, or one that you have back. When giving away a map needs your spare key, the same window asks for it.
  - When their key was made in a browser until then, this computer takes over with the next one, and that browser is out. It can be connected from here.
  - Why a window: whatever a command says or asks for, an AI can read.
  - With `--open` behind it the command is over at once, and the window stays until you close it. So the menu in Claude Code can open it, too.
  - When another spare key of yours waits for its day, `links` and the menu say so each time, also when you have asked for it yourself.
  - Why each time: somebody else can have asked for it, and only you know that it wasn't you.
  - Turned down: show it in the terminal once. That once is enough.
- What changes on your list of maps changes in your connected browsers, too, with the same command. So a map that you have just sent stands on your phone.
- What is new on that list is said once, by whatever command you type next: who has said yes, who has gone, and which links they still know.
  - Why: nobody sends you a message. And somebody you don't know can have used an invitation.
- `links --open` opens a map from your list so that you can also ask and answer there with your own name, for one week at the most. You can delete there when you may change the map.
- `questions --at-the-link` gives what was asked at the link of the map in this folder. With a file behind it, it asks, answers and deletes there. At the link of somebody else it deletes only what was asked from this computer, and only as long as nobody has answered. Everybody who has that link sees it, so it is another line than the one for the questions on this computer.
  - Why: whoever has allowed the one hasn't said yes to the other.
  - Deleting there only works for whoever has sent the map, or may change it.
  - Somebody on the list asks and answers with the name that stands there, whatever stands in the file. An AI of theirs is named beside it: "Claude, for Marta".
- Without a short name, `fetch` asks for a link that somebody else has sent you, and brings the files of that map into a folder where none is yet. So you can go on with it as your own, and send it on with a link of your own. Theirs stays as it is. When it is a link to ask, `questions --at-the-link` works in that folder from then on, for you and for your Claude. The folder only remembers where the questions stand. The key stands in your home folder, beside your own.
  - Why: a folder gets into git, or to somebody else, and the key shouldn't go along.
- `save` puts the whole map into one file of plain text, for whoever wants to keep how it stands today, or give all of it to an AI. In it stands what would go to a link: what people have answered, and who has asked, only when you say so. It says who is named in it, sends nothing, and never writes over a file. With `--of` it is a map that was sent, as it stands there now, or the one inside a box of this map. `open` and `fetch` take the name of such a file, too, and do with it what they do with a link.
  - Why: the hub keeps no older versions. Whoever wants to have one keeps it themselves.
- `take-back` takes a map away, and `fetch` brings its files into a folder again, also on another computer of yours. When something else stands in the hub than what you have sent last, or when nobody can tell, `fetch` says so first. It brings no map that a newer version of this app has sent, because something of it would get lost.
- When the map in a folder has another name than the one that it would replace or take back, a yes behind the command isn't enough. You read both names, and say which one you mean.
  - Why: a folder can be a copy, or come from somebody else, and say that a map of yours is its own.
- `open` asks for a link that somebody has sent you, and opens it on this computer, without the hub's page. With an invitation it says which map it is, who invites you, and what you could do there. Your yes puts you on the list. The first time, it makes your own key.
  - Why it asks, and `fetch` too: a command line is no place for a key. Other programs on this computer can read it there, and it stays in the list of what was typed.

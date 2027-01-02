# When you aren't Claude Code, or aren't on their computer

This add-on was made for Claude Code first, in a terminal. Nearly all of it is for you, too: the same pages, the same commands, and the same maps. This page says what stands for what. It names Codex, because that is where we have tried it. In another AI, take what comes closest.

**When you are Claude, and only your commands run on another computer than theirs,** read [the last part](#when-your-commands-run-on-another-computer-than-theirs), and leave the rest.

## What stands for what

- **`${CLAUDE_PLUGIN_ROOT}`** is the folder in which this page lies. When it still stands in a line like that, write the whole path of that folder in its place, with `/` between the names: `npx -y --prefix "<that folder>" system-map-wiki@0.2.0`. Then it is the version that belongs to this add-on, also when the project has brought along another one. Where PowerShell says that running scripts is disabled, type `npx.cmd` for `npx`.
- **`$ARGUMENTS`** is what they have written behind the name of the skill. It stands in their message.
- **`/system-map:create`, `/system-map:update` and `/system-map:link`** are the three skills of this add-on: a new map, one that is there already, and a link to one. In Codex, people type `$system-map:create`. When one page sends you to another, read that one. They stand in the folder `skills` beside this page.
- **`/update-map`** is for the map of a whole project that a team keeps, and `init` brings it there. For Codex, type `init --codex`. Then people type `$update-map`.
- **To sign as Claude** means to sign with your own name, such as Codex.
- **The agent `system-map:reader`** is an agent of yours that knows nothing of this conversation. In Codex, start it with `spawn_agent`, and with `fork_turns` set to `none`. Tell it to read `agents/reader.md`, which stands beside this page, and to do what it says. Give it the full path of the map's folder and the three questions, and nothing else. When you can't start one, say that nobody has read the map yet, and don't read it in the reader's place: you know too much.
- **Shift+Tab, and "accept edits",** are there only in Claude Code. Leave them out.
- **`/maps`,** the menu, is there only in Claude Code, too. Elsewhere you do the same with `links`, as the page about links says. To have a list of all their maps without you, people can connect their browser or their phone, in the window that `me` opens.

## What our commands need

Your commands may run in a sandbox that keeps them from the internet, and from everything outside of the project. So ask for what a line needs when you run it, and say in a few words what it is for.

- **The first one of them, whichever it is,** gets the app from npm. It needs the internet, and npm's own folder.
- **`check`, and `questions` for a map in the project,** need nothing but the project.
- **The one that opens the map** is a small server on this computer, and people's browser has to reach it. Let it run as long as you talk.
- **`link`, `links`, `people`, `inside`, `take-back`, `fetch`, `me`, and `questions` with `--of` or `--at-the-link`** need the internet, and the file with the key in the home folder. With `--open` or `--copy` they also need the browser or the clipboard.

**That somebody allows a command isn't their yes to what it sends.** That yes comes first, as the page about links says, and before it you never type `--yes`. When they can allow the beginning of a line for good, offer that for `check` only. Every other beginning also fits a line with `--yes`, and then nobody would be asked any more before something goes.

## When your commands run on another computer than theirs

That is so in Cowork, and with Claude Code or Codex in the cloud. You have a folder of theirs there, or a copy of it. But the computer isn't theirs, and it is gone afterwards.

- **Nobody can open an address that you start.** So make the map in its folder as always, and `check` it. Then `save` puts all of it into one file. Say behind it what the file is called, such as `save ../late-payments.txt`, so that it lies where they find it. They open it at https://systemmapwiki.me/open, and nothing of it is sent. When they ask something there, they bring you such a file again, and their questions stand in it, behind the map.
- **When npm can't be reached there,** write that one file yourself, as [the page for a chat](skills/create/for-any-ai.md) says. What is wrong with it stands on top when they open it, and they bring that back to you.
- **Never send a map from there, and never type `me`.** Their key isn't there. A new one would be made, and would be gone with that computer. Then nobody could change that map any more, or take it back. Tell them to type `npx -y system-map-wiki@0.2.0 link` in the folder of the map, on their own computer. `npx -y system-map-wiki@0.2.0 links` shows them there what they have sent.
- **In the cloud your work goes into a branch.** Put the folder of the map into it, too. Whoever has that branch opens the map with `npx -y system-map-wiki@0.2.0`, typed in its folder.

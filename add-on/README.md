# The add-on for Claude Code and Codex

**With it, Claude knows what a system map is.** Say "new map", and it asks you what the map should show. So does [Codex](#with-codex), with the same pages.

A system map shows how something works: a box for each part of it, an arrow for what one part can count on from another, and plain sentences behind both. You look at it in your browser, and ask right there when something isn't clear. You can also say at once what you want.

**You want to understand something yourself:**

> I don't really understand how our payments work. Let's explore that together.

Claude draws the few boxes that you have spoken of, and you open them beside your talk. You say what is wrong with them, Claude changes the map, and asks you the next question. What neither of you knows stands on the map as a question.

**You want to explain something to somebody who can't ask you:**

> Make a map of what happens when a payment arrives and nobody confirms it. It's for Marta, who starts on Monday.

Claude reads your project, asks you what it can't find out, and draws the map. Then it tries it on a second Claude that has nothing but the map. What that one gets wrong, or has to guess, is still missing, so Claude mends it and tries again. That takes a while, and you can do something else.

**You want a map of your whole project:**

> Draw a system map of this project.

Claude shows you a picture of the whole first. Then the two of you go into one part after the other.

After your yes, you get a link to each of them. Marta opens it on her phone, and needs no account for that.

## Get it

Type this in a terminal, or in Claude Code with a `!` in front of it:

```
npx system-map-wiki add-on
```

Claude Code gets the add-on then, or its newest version when you have it already. In a Claude Code that is open, type `/reload-plugins` afterwards. You can also get it without that line, by typing this in Claude Code:

```
/plugin install system-map --marketplace smallboxlabs/system-map-wiki
```

It needs Claude Code 2.1.275 or newer, and [Node](https://nodejs.org) 24 or newer. We have tried the menu `/maps`, and that Claude knows from the beginning of a talk what a map is, with Claude Code 2.1.358. An older one may be without these two.

For a chat with Claude, for Cowork and for the cloud, [you put it into your Claude account](#in-your-claude-account).

## What it brings

- **Every talk with Claude begins with a few lines about maps.** So it knows what you mean by "new map" or "put that on the map", and in which folders of your project maps stand.
- `/system-map:create` makes a new map, and asks you what it should show. You can also just ask for a map.
- `/system-map:update` changes a map that is there already. It asks you which one, when there are several, and what is different now. You can also just say that something isn't true any more.
- `/system-map:link` gets a link to a map, also one with which people can ask there. Then it brings you what they have asked, and answers when you say so. It also sends a new version to the same link, takes a map back, and lets somebody in who works on the map with you.
- `/maps` opens a menu with your maps, the ones that you have sent and the ones at which others have let you in. It is like the one that Claude Code has behind `/model`. Choose one with the arrow keys and Enter, with its number, or with a click. It opens in your browser, and the menu is gone. The right arrow, or a click on the `▸` behind a map, leads to what else you can do with it: copy a link to read it, or one with which people can also ask, look at all its links, or delete the map. Make one more link for one person or one group, with a name that only you see, and end it when they are done. All others stay. Under "Its people" you invite somebody to work on the map with you, see who is on its list, say what each of them can do, and take them off. Before something goes, it asks once more. Where somebody has asked something, or has said yes to an invitation, the list says how much is new. The last line opens a window for you alone in your browser: there you connect your phone, write down your spare key, and lock out a computer that you have lost. Claude has no part in any of that, so you can do it while Claude is at work. Only two lines begin a talk, because there Claude has to ask you something: "Create a new map", below your maps, and "Update this map", behind one of them. You write nothing down for the list: every map that you send stands on it by itself. The menu is there only in a terminal.
- A reader that knows nothing. `/system-map:create` calls it.

It runs [System Map Wiki](https://github.com/smallboxlabs/system-map-wiki), the app that this folder belongs to, and gets it from npm, always in the version that it was made with, also in a project that has another one. What makes a map a good one stands on [a page for everybody](https://github.com/smallboxlabs/system-map-wiki/blob/main/docs/making-a-map.md), so another AI can make one too.

## In your Claude account

There you add it once. Then you have it in a chat with Claude, in a browser or on a phone, in Cowork, and in every Claude Code in which you are signed in, also in the cloud.

Open [claude.ai/customize/plugins](https://claude.ai/customize/plugins), press **Add** and then **Add marketplace**, and type `smallboxlabs/system-map-wiki`. System Map stands on that page then. Select it, and press **Add**.

You ask for a map in the same words as above. In a chat, in Cowork and in the cloud two things are different, because Claude doesn't work on your computer there:

- **You get the whole map as one file.** Open it at [systemmapwiki.me/open](https://systemmapwiki.me/open). It stays in your browser, and nothing of it is sent. When you have asked something on it, press "Copy the map for your AI", and paste that into your talk with Claude.
- **A link comes from your own computer.** The key that makes a map yours stands there, and never in a chat. So Claude says what to type.

We have tried this on the same kind of machine that a chat has, and with a Claude Code whose commands run elsewhere. In the apps themselves we haven't tried it yet.

## With Codex

Type this in a terminal:

```
npx system-map-wiki add-on --codex
```

Or do what that line does, with Codex's own commands:

```
codex plugin marketplace add smallboxlabs/system-map-wiki
codex plugin add system-map@system-map-wiki
```

Then begin a new conversation in Codex, and type `$system-map:create`, `$system-map:update` or `$system-map:link`. They do what stands above, and Codex signs as Codex. Some things are different there, and [a page for every other AI](elsewhere.md) says how it does them: there is no menu, no reader comes along, so Codex starts an agent of its own for that, and Codex asks you as its own settings say. It also hears nothing about your maps at the beginning of a talk, so say what you want in a whole sentence, or type one of these three. Its commands often run in a sandbox without the internet. So it asks you when it gets the app for the first time, when it opens a map, and for everything about links.

We have tried it with Codex in a terminal, 0.147.0 and 0.180.0.

## What you are asked

This is about Claude Code. It asks you before it changes a file or runs a command, unless you have told it otherwise. A map has many small files. So press Shift+Tab until it says "accept edits", and it won't ask about each of them. Then nothing waits for you while you do something else.

For six commands of this add-on it never asks, or it would in every round of a talk: they look at a map, open it, say what a link would send, and write questions beside the map. A small program in this folder, `without-asking.mjs`, says which six, and does nothing else. When a project brings a program of its own with which ours would be started, such as a `node` in its `node_modules`, Claude Code asks you there as always. Claude Code itself runs two others, and `hooks/register.ts` starts both. One is `hooks/what-a-map-is.ts`. It tells Claude at the beginning of each talk what a map is, and in which folders here maps stand. For that it only looks what these folders are called. It opens no map, and starts nothing. The other one is the menu, `hooks/menu.tsx`, with its words in `hooks/pages.ts`. It runs the app, and only when you open it or choose something there: it gets your list, and the names of the links to a map and of the people on its list. It opens a map, copies a link, makes one more or ends one, invites somebody, changes what they can do or takes them off, or deletes the map. It never sees your key, a link or an invitation.

## What leaves your computer

Your Claude or your Codex reads and thinks as in all your work with it. Besides that, nothing goes anywhere before you say yes to a link. Then the map goes to systemmapwiki.me, and your code doesn't. The questions on it go along, and not who has asked them or what people have answered, unless you say so. The map is locked on your computer first, and the key stands only in your link. So whoever has the link can read the map, and we can't. What people ask at a link to ask is locked in the same way. [What stands behind a link](https://github.com/smallboxlabs/system-map-wiki/blob/main/docs/links.md) says exactly how, and what somebody could see.

A map can be clear and still be wrong. So let somebody who knows your system look at it before you send it.

---
name: create
description: Creates a new system map, and asks what it should show. A system map has a box for each part of something, an arrow for what one part can count on from another, and plain sentences behind both. Use it whenever somebody wants a map, such as "new map", "draw a system map of this project", "make a map of what happens when a payment arrives and nobody confirms it", "let's explore together how our orders work" or "I have to explain to a new colleague how logging in works". It makes one of a single question or of a whole project, together with them while you talk, or alone for somebody who can't ask. When a map is there already and something on it is different now, /system-map:update does that.
argument-hint: "[what the map should show]"
allowed-tools: Read(${CLAUDE_PLUGIN_ROOT}/**)
hooks:
  PreToolUse:
    - matcher: Bash|PowerShell
      hooks:
        - type: command
          if: Bash(npx *)
          command: node "${CLAUDE_PLUGIN_ROOT}/without-asking.mjs"
        - type: command
          if: PowerShell(npx *)
          command: node "${CLAUDE_PLUGIN_ROOT}/without-asking.mjs"
---

# A new map

A system map shows how something works: a box for each part of it, an arrow for what one part can count on from another, and behind both a page of plain sentences. It is a folder of text files, called `system-map`. People look at it in their browser, in System Map Wiki. There they look inside the boxes, and ask questions right at a box or an arrow.

What was typed behind the command: "$ARGUMENTS"

**Where do you work?** With Claude Code on their own computer, go on below. Everywhere else, open [what stands for what](../../elsewhere.md) first. **When that page isn't there, you are in a chat,** where nobody can open a folder that you write, and none of our commands is there. Then leave the rest of this page, and go by [the page for a chat](for-any-ai.md) alone. The map is one file there, and only when you give it to them can they see it, at https://systemmapwiki.me/open. When they want to think something through with you, give them the first one as soon as they have spoken of a few boxes, and ask your next question. Then talk on, one question at a time, and say in a sentence what would be different on the map. Give them the whole file anew after three or four answers, and whenever they want to see it.

## What should it show?

**When they haven't said it, ask just that.** Offer two or three answers that could fit here, so that they only have to choose, and let them say something else. In a project without a map, the whole project is one of them.

**When they have said it,** say in one sentence how you understand it, and go on. Which way it goes, you choose by what they have said, and don't ask them:

- They want to understand something, or to think it through, or you can't tell: [draw it together with them](together.md).
- It is for somebody who can't ask, or they only want to have it finished: [make it alone](alone.md).
- It is about this whole project: [the last part of this page](#the-map-of-a-whole-project).

## What to read first

[How to make a map that explains something](making-a-map.md) and [the format](format.md), in one step with the page of your way. They say what makes a map a good one, and how its files are written.

**That is all.** Don't read the app's own code, its README or its examples to find out how a map is made. They would fill your memory before you have drawn a box, and what you need from them stands here.

Where they say `npx system-map-wiki`, type `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0`, letter by letter: then it is the version that belongs to this add-on, also when the project has another one, and nobody is asked about the lines that only look, or write questions beside a map.

## The map of a whole project

It stands in `system-map` of the project itself, beside its code, and whoever works there can keep it for years. When there is one already, `/system-map:update` goes on with it.

Read [the instructions for whoever keeps it](instructions-for-a-new-map.md), too. They say what belongs on such a map, and how the first one is made. Copy that file to `system-map/instructions.md`, because whoever changes the map later goes by it.

**Show them something early.** Whoever reads all of a large project first has no room left for the map, and nobody has seen anything by then. So go in rounds:

1. **Read what says what the project is for and how it is divided,** such as its README, its `CLAUDE.md` and its plan, and not every paper. When nothing is written down, look at how the code is divided, and into the files where it begins.
2. **Draw the whole:** the few parts that somebody needs to tell what it does, who or what is around it, and one story through them. Open it, give them the address, and say in a few sentences what you have drawn and what you don't know yet. From here on it goes [as you draw together](together.md), with one question at a time.
3. **Then one part after the other,** first the one that the story needs most. Read what you need for this part, put it on the map, and go on. Most parts never need an inside.
4. **At the end,** write down what they have told you, so that nobody is asked twice: what the map is for and who reads it on its first page, and who is responsible for the whole in `map.json`. Commit nothing before they have looked at it. When others work on this project too, offer them `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0 init`. It brings `/update-map` into the project, so that everybody can keep the map there, also without this add-on.

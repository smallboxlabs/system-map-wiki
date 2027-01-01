---
name: make
description: Makes a small map that explains one thing to somebody who can't ask, and tries it on a reader who has nothing but the map. Use it when somebody wants a map of how something works, or of what happens when it doesn't, such as "make a map of what happens when a payment arrives and nobody confirms it" or "I have to explain to a new colleague how logging in works". Also when they want to change a map like that, bring it up to date with what people have answered on it, or have something asked there. When they want to think something through with you while the map grows, /system-map:together does that. The map of a whole system, which a team keeps beside its code, is something else, and /update-map does that.
argument-hint: "[what it should explain, and to whom]"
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

# A small map for one question

Somebody wants to understand one thing, and nobody is there whom they could ask. The map is all they get. You make it alone, and show it when somebody has read it.

What was typed behind the command: "$ARGUMENTS"

**Where do you work?** With Claude Code on their own computer, go on below. Everywhere else, open [what stands for what](../../elsewhere.md) first. **When that page isn't there, you are in a chat,** where nobody can open a folder that you write, and none of our commands is there. Then leave the rest of this page. Go by [the page for a chat](for-any-ai.md) alone, and give them the whole map as one file, which they open at https://systemmapwiki.me/open.

**Read [how to make a map that explains something](making-a-map.md) and [the format](format.md) first, both in one step.** They say what makes a map a good one, and how its files are written. Where they say `npx system-map-wiki`, type `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0`, letter by letter: then it is the version that belongs to this add-on, also when the project has another one, and nobody is asked about the lines that only look, or write questions beside a map. Here stands how it goes in Claude Code, one heading of that page after the other.

1. **What is it for?** When you have heard for whom it is and what they should be able to work out, say in one sentence how you understand it, and go on. When you haven't, ask that, and nothing else yet.
2. **Follow the story.** Then ask once, and only about what you can't find out and what would change the map. When nobody can answer, go on, and say what you took. Say also that the rest takes a while without them, and that Shift+Tab, until it says "accept edits", keeps Claude Code from asking about every file.
3. **Draw it.** Give the map a folder of its own, such as `maps/late-payments`, or a place where this project keeps its documents. In it stands the folder `system-map`. A map that the project has already stays as it is. Write all files at once. Then, in the map's folder:
   - `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0 check` says what is wrong with it.
   - `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0` opens it, and says at which address. Only a browser on the computer where you type this gets there. Let it run in the background.
   - `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0 questions to-ask.json` puts your questions there, each at its place. Write them into that file first, in the map's folder, as [the format](format.md#in-a-terminal) says it, and sign as Claude.
4. **Let somebody read it who knows nothing.** That is the agent `system-map:reader`. Give it the full path of the map's folder and the three questions, and nothing else: not what the project does, not what you expect, and not that one of them has no answer. After you have mended the map, start a new one.
5. **Is it true?** Go through every arrow once more with the places in front of you that you have it from.
6. **Show it.** Say where it stands open. When your commands run on another computer than theirs, they can't open that. Then `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0 save <file>` puts the map into one file, and they open that one at https://systemmapwiki.me/open. And say in a few sentences:
   - what the reader made of it: the three questions, and what it has answered. So they see at once when something isn't as they mean it.
   - what nobody has decided
   - that it can be clear and still be wrong. So somebody who knows this system should look at it before anybody else gets it.
   - that `/system-map:link` gets a link to it, for whoever it is for

## When the map is there already

Read all of it first, and the questions: `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0 questions`, in its folder. What it is for stands on its first page. Change what is different, and nothing else. Then look for sentences that aren't true any more because of it.

A question goes when the map says what it asked: [the format](format.md#in-a-terminal) says how. It stays when nobody has decided it, also when somebody has written what they think.

Let a new reader try it. Then `/system-map:link` sends the new version to the same link.

When somebody wants the map of a whole system, which their team keeps, `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0 init` brings `/update-map` into the project.

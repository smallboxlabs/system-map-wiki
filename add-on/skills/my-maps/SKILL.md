---
name: my-maps
description: Lists the maps that somebody has sent, with the day of each, and gives them the link of the one that they name. Use it when somebody wants to see their maps or open one of them, such as "show me my maps", "which maps have I sent?" or "where is the one about the bakery?". To send a map, or to take one back, /system-map:link does that.
argument-hint: "[which one you want to open]"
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

# My maps

Somebody wants to see which maps they have sent. Every map that they send stands on their list by itself. A key of their own finds the list again. It is in the file `.system-map-wiki-key.json` in their home folder. Never read that file, and never copy it anywhere: the command below does all of it.

What was typed behind the command: "$ARGUMENTS"

1. **Show them the list.** `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0 links` gives it, the last one first. Number the maps, and say of each one what it is called and on which day it was sent. When the command says that something is wrong with one, say that too. In front of each stands its short name, such as `7KpXw2R`. You need it for the next step, and they don't. So leave it out, unless two maps are called the same.
2. **Ask which one they want to open,** and nothing else. When they have said it already, go on. When it can be two of them, ask.
3. **Give them the link of that one.** `npx -y --prefix "${CLAUDE_PLUGIN_ROOT}" system-map-wiki@0.2.0 links <short name>` gives it. Give it to them as it is printed, all of it, and say that whoever has it can read the map. Never get the links of the others, too. Write it nowhere else, not into a file and not into a commit.

**When they miss one,** say what it can be: it was never sent, and stands only in a folder of theirs. Or it was sent with another key, from another computer. Or it was taken back. Don't search their computer for it. Ask in which folder they made it. `/system-map:link` sends it from there, and then it stands on the list, too. Say the same when nothing was sent yet.

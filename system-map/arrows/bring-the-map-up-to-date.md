---
from: people
to: claude-code
when: there are answers in the wiki, or something was decided while people worked
gets: what Claude would change, and after a yes the new map
note: with /update-map
---
# Tell Claude to update the map

A developer types `/update-map`, or `$update-map` in Codex, and Claude looks at what has been asked and answered. Behind it they can write what else belongs on the map: `/update-map we decided today that a room is kept for fifteen minutes`.

## What people can count on

- Nothing on the map changes before somebody has said yes.
- When a promise would change, Claude says who counts on it.
- Claude says which questions the map would answer then, so that they can go, and which ones stay. It also names the ones that nobody has answered yet, the oldest first.
- When two people have said different things, or nobody has decided, Claude asks. It doesn't choose.
- Claude begins with what the map says already, and looks at what was built since. Where the code does something else now, it asks which of the two was meant.
- With the [add-on](make-a-map-of-this.md), `/system-map:update` does this for every map of theirs, also for a small one, and for one that stands in another folder. When they haven't said which one, Claude asks. In a project that has `/update-map`, the map of the project changes as that says.
- When there is no map yet, Claude draws a first one. It reads what your team has written down, and then the code, and asks once for what it can't find there. It also suggests which kind of map you need: the system as you mean it to be, as it works today, or both.
- It never runs by itself, also not at the end of a session. When something was decided, Claude suggests it.
  - Why: otherwise the map would say what Claude understood, and not what people decided.

---
from: claude-code
to: server
when: the map that everybody shares answers a question, or the question doesn't matter any more
gets: the question is deleted, or the reason why it stays
---
# Deletes the answered question

## What Claude can count on

- A question is deleted only when nobody has added anything since Claude read it. When somebody has, Claude hears that, and reads it again.

## What the wiki can count on

- A question that was answered goes only when the answer is on the main branch, and the team's wiki shows it. A draft doesn't count.
  - Why: a draft can be thrown away, and then the answer would be gone from both places.
- A question at a link goes when the map at that link has the answer. So the new version is sent first, and only then the question is deleted.
  - Why: whoever has asked opens the link again, and should find the answer there.
- As long as a change of the map waits for somebody's yes, Claude says so at the question. When it becomes a no, Claude says why.

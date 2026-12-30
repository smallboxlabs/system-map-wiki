---
inside: wiki
responsible for: sending a map, locked, and opening it with its link
code: src/links
---
# Links

## Why it is on its own

It is the only part that sends something away from your computer. So whoever wants to know what leaves it has one place to look. And a map is locked on one computer and opened on another. Both use these same lines, so they can't drift apart.

## Rules

- The map is locked before it goes. The key stands in the link, behind the #, and a browser never sends that part to a server.
- Every other key is made from [your own one](../arrows/where-is-my-key.md): the one in a link, and the proof that a map is yours. Your own one goes nowhere.
  - Why: so there is one thing to look after, and no account.
  - Turned down: send your own key along with every map. Then the hub would have what changes all of them, and could see which ones belong together.
- The list of what you have sent stands in the hub too, and is locked like a map. So on another computer your key is enough, and you have all of them again.
- What was locked once is opened by every later version of this app.
  - Why: a link that somebody put into a document has to work in three years.
- It takes only what browsers and Node bring along: HKDF, AES-GCM and gzip. Nothing about it is our own invention.
- What isn't a map isn't shown as one. Something small that unpacks to something huge isn't unpacked.
  - Why: anybody can send something to the hub, and nobody there can look at it first.
- It doesn't know what a map means. It gets the texts, and hands them on.

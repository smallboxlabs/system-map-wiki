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
- There are two links to a map: one to read it, and one to read it and ask. The second one is the first with one more part behind it. Whoever has it sees what others have asked and answered with it. With neither of them can somebody change the map.
  - Why: a link gets passed on, and whoever has it can do what it allows. A stranger's question does no harm. A map that a stranger has changed does.
  - Turned down: a link with which others change the map. Whoever wants to say it differently brings the map home, changes it there, and sends you a link to that one. Then you decide.
- What people ask at a link is locked in their browser with the key in that link, before it goes. It [stands beside the map](../arrows/keep-this-locked-map.md) and not in it, so a new version of the map never touches a question.
- For each question that somebody asks at a link there is a ticket, as for a coat at a cloakroom. With it they take the question back, as long as nobody has answered. All of their tickets are made from one key, which stays where they have asked: in that browser, or in their home folder.
  - Why: so it is the same person, and nobody has to know who. No ticket looks like another, so none of them tells the hub which questions come from one person.
  - Why only until somebody answers: that answer would go with the question.
- You can throw away the link to ask and get a new one, and the link to read stays the same. Whoever has the old one can still read the map with it, and nothing more. When they shouldn't do that either, take the map back.
- Every other key is made from [your own one](../arrows/where-is-my-key.md): the one in a link, and the proof that a map is yours. Your own one goes nowhere.
  - Why: so there is one thing to look after, and no account.
  - Turned down: send your own key along with every map. Then the hub would have what changes all of them.
- An address says itself whose it is. Its first seven letters are by chance, and are the map's short name. The others are made from the proof. So the hub can tell who may change what stands there, and has to remember nobody.
  - Why: a link that somebody has taken back still stands in old documents, with its key. It must never open something of somebody else.
  - Turned down: the hub remembers who came first. When it loses that, or gets an older state back, whoever comes next has the address.
- The list of what you have sent stands in the hub too, and is locked like a map. So on another computer your key is enough, and you have all of them again. And should the list ever be gone, your key and a short name are still enough to take that map back.
- What a newer version of this app has written into the list stays there, also when an older one changes it.
  - Why: somebody can have both, on two computers, or in two projects.
- What was locked once is opened by every later version of this app.
  - Why: a link that somebody put into a document has to work in three years.
- It takes only what browsers and Node bring along: HKDF, AES-GCM and gzip. Nothing about it is our own invention.
- What isn't a map isn't shown as one. Something small that unpacks to something huge isn't unpacked. And no page can be so long that a browser stands still with it.
  - Why: anybody can send something to the hub, and nobody there can look at it first.
- A link can lead to a hub of somebody else. That one can't send this computer on to another address, and what it says stands behind its name.
  - Why: whoever sends such a link chooses where it leads, and that can be a place that only this computer can reach.
- It doesn't know what a map means. It gets the texts, and hands them on.

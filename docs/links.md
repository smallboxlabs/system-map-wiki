# What stands behind a link

`npx system-map-wiki link` locks a map on your computer, sends it to a hub, and gives you a link. Whoever has the link can open the map. There is a second link to the same map, with which people can also ask and answer. This page says how that is done: for whoever wants to check it, open a map with a program of their own, or run a hub of their own. The code is in [`src/links`](../src/links), and tests hold it to these lines.

## A link

```
https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT
```

- **In front of the #** stands the hub, and an address there: 22 letters. The first 7 are by chance, and they are the short name of this map. The other 15 are made from the proof that the address is somebody's, so an address says itself whose it is.
- **Behind it** stands the key: 16 bytes, or 22 letters. A browser never sends to a server what stands behind a #.
- Behind the key there can be a place on the map, as in the wiki's own addresses: `…#4hA3gDjHv5HPTZp6xE1aLT/arrows/save-this`.
- **A link to read and ask** has one more part, behind a `-`: another 16 bytes in 22 letters, the key for asking. Without that part it is the link to read.

```
https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT-PhNBmk2vAVNU3AbWKavfGF
```

- **When somebody opens a map of their own,** one more part stands behind that, after a `~`: the proof to delete, in 44 letters. It is in no link that they give away, and the page takes it out of its address at once.
- Mails and chats put things into a link on its way, such as a slash or `?from=chat` in front of the #, or a full stop behind the key. All of that is passed over.

Bytes are written in the letters `123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz`, which others call base 58: as one large number, and always with as many letters, so there can be a `1` or more in front. 16 bytes are 22 letters, and 32 bytes are 44.

## A locked map

| Bytes | What they are |
|---|---|
| the first one | `1`: the format that this page is about |
| the next 12 | by chance, and new every time |
| all others | the packed map, locked with AES-128-GCM. The key is the one in the link, the IV is those 12 bytes, and the additional data is the first byte. The last 16 bytes are the tag |

Packed means gzip, and in it stands a text in UTF-8:

```json
{ "is": "map", "day": "2026-12-30", "toTry": true, "map": { "map.json": "…", "parts/desk.md": "…" }, "questions": { "how-long-mxmzv340.json": "…" } }
```

`map` is the folder `system-map`, file by file, as [the format](format.md) says it, without what is only for the team: the address of its wiki, and its instructions. Only a map that is there to try has its instructions with it.

`questions` is the folder `.system-map-wiki`, and it is empty when somebody has left the questions out. Most of the time only the questions go along. Then `Somebody` stands in the place of every name, and in the place of every answer a sentence that says that it was left out. So whoever reads it knows that there is one.

`toTry` stands there only when whoever has sent the map wants people to try asking and answering in it. What they write stays on their own page then. The hub never gets it, and neither does whoever has sent the map.

Whoever finds something here that they don't know passes over it. When it is in the map itself, they show the rest, and say that something may be missing: [when the format changes](format.md#when-the-format-changes).

A map can have 500,000 letters and 500 files, and no file more than 40,000 letters. Locked, it can have 128 kB. Something small that unpacks to more than that isn't unpacked any further. These limits can go up one day, so whoever opens a link then reads that the map is larger than their version can open, and not that it is none.

## What people ask at a link

What people ask and answer stands in the hub beside the map, piece by piece. Every piece has a name of 22 letters by chance. A question stands under its own name, and an answer under the question's name and its own one: `<question>/<answer>`.

Each piece is locked by itself, in the same way as a map, with two differences. Its key is made from the one for asking, as [the keys](#the-keys) say. And behind the first byte the additional data has the place of the piece, `<question>` or `<question>/<answer>`. So nobody can put an answer under another question without the key, also not the hub. A locked piece can have 16 kB. This stands in a question:

```json
{ "id": "how-long-mxmzv340", "at": "arrows/save-this", "who": "Marta", "day": "2026-12-31", "words": "…" }
```

An answer has `who`, `day` and `words`. All of it means the same as in [the format](format.md#questions), and `id` is what the file of the question would be called.

Whoever reads it puts the questions that came along with the map and those at the link together. To answer one that came along, a copy of it is put at the link first. When the `id`, the place and the words are the same, the two are one question. When two different questions have the same `id`, both are shown.

Everybody who has the link can write a piece, under any name and with anything in it. So nothing of it is taken for granted. A piece that can't be read is passed over, and the others are shown.

When somebody brings a map home with a link to ask, that link stands in their home folder, in the file `.system-map-wiki-links/<address>`. The project has only the address, in the file `.system-map-wiki/.ask`, because a project gets into git or to somebody else, and a link has a key in it.

## The keys

Somebody has one key of their own, 32 bytes by chance, in the file `.system-map-wiki-key.json` in their home folder. It goes nowhere. A build that sends a map for a team finds a key of the team's at the same place. Every other key is made from it with HKDF-SHA-256, without a salt, and with one of these texts as its info. `6Tn4GkB` is the short name of the map:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: opens maps/6Tn4GkB` | 16 | the key in the link to this map |
| `system-map-wiki: changes maps/6Tn4GkB` | 32 | the proof that this map is theirs |
| `system-map-wiki: the list` | 16 | its last 7 letters are the short name of the list of what they have sent |
| `system-map-wiki: asks at maps/6Tn4GkB/0` | 16 | the key for asking at this map, in the link to ask |
| `system-map-wiki: deletes at maps/6Tn4GkB/0` | 32 | the proof with which they delete what was asked there |

The number at the end says how many links to ask somebody has thrown away at this map before. So the next one is another link.

Everybody who has a link to ask makes two more from the key for asking, in the same way:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: opens questions` | 16 | the key for every question and every answer at this link |
| `system-map-wiki: asks` | 32 | the proof that they have the link to ask |

The hub knows only the SHA-256 of the proof to ask, and of the one to delete, each of its 44 letters. It gets them from whoever has sent the map.

**A ticket** takes one question back, as at a cloakroom. Whoever asks something has a key for that, 32 bytes by chance, which goes nowhere. In a browser it stays in that browser. In a terminal it stands in the home folder, in the file `.system-map-wiki-links/tickets`. It has nothing to do with somebody's own key, so whoever only asks needs none of those. The ticket is made from it in the same way as the keys above:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: takes back questions/6Tn4GkBybTYQUi2Vr2ZREa/WmTqL8dZcY3vNfJr5XeKpB` | 32 | the ticket for the question that stands at `WmTqL8dZcY3vNfJr5XeKpB`, at the map with this address |

With the question the hub gets only the SHA-256 of these 44 letters. Every question has another ticket, so none of them says which questions come from the same person. A ticket is good for nothing without the link to ask.

**An address** is the short name, and behind it the last 15 letters of a SHA-256: the one of the short name and the proof in letters, one written after the other. So the hub can tell from the address alone whether a proof fits it. It has to remember nobody, and when a map is gone, nothing of it has to stay there. Whoever wants to change a map of somebody else would have to find a proof that fits its address. No quicker way is known than to try about 2^88 of them, and each try counts for that one address only.

A proof is good for one address. It says nothing about the key that it was made from, or about another map of the same person.

**The list** is locked in the same way as a map. Its address, its key and its proof are made like those of a map, with `lists/` in place of `maps/`. This stands in it:

```json
{ "is": "list", "maps": [{ "address": "6Tn4GkBybTYQUi2Vr2ZREa", "name": "…", "day": "2026-12-30", "version": "…" }] }
```

At a map there is also `"thrownAway": 1`, when somebody has thrown away that many links to ask at it. `version` is the SHA-256 of the locked map that was sent last, in hexadecimal digits. So a program can tell when something else stands there, and when a folder has an older version than the one that was sent last. For that, the file `.system-map-wiki/.link` in a project has two lines: the address, and the version that this folder has. What a program doesn't know in the list, or at one of its maps, it writes back as it was: a newer one may need it.

**To try a program of your own:** from the key `HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu`, which belongs to nobody, and the short name `6Tn4GkB` come the key `4hA3gDjHv5HPTZp6xE1aLT`, the proof `5Hac6rsqzVmk3BJf64QC5rCgCaW5bayUHgJWfXL7Zi4y` and the address `6Tn4GkBybTYQUi2Vr2ZREa`. The list of this key stands at `aPitTR4rY1dn6hpcfUibEg`. The key for asking at this map is `PhNBmk2vAVNU3AbWKavfGF`. From it come the key for the questions, `5QSgdDAhURi5RqonpkLMJG`, and the proof `2HM4vtcvJFg4V34wPjwD2XTaVz7jPJpHBwhvVwMKBiCG`. The proof to delete is `GZQ4TcnfgEUE7iwUsc1iCaQhLG83tAPahK27DEau4jcW`. When somebody asks with the key `HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu`, the ticket for the question `WmTqL8dZcY3vNfJr5XeKpB` at that address is `3x1NaBpbxshfTmhWPfxD2BBYnpfhHv4dTqM5hQbif4Zp`.

## What the hub is asked

A map stands at `/api/maps/<address>`, and a list at `/api/lists/<address>`.

| Request | What it does |
|---|---|
| `GET` | gives what stands there, as `application/octet-stream`. The `ETag` is its SHA-256, in hexadecimal digits |
| `HEAD` | says whether something stands there, with the same `ETag`. Neither of these two counts as a visit. With the proof to ask at a map, or the one to delete there, `Hub-Questions` says how many questions are open at it. With the one to delete, `Hub-New` also says how much has come since whoever has sent the map has looked last |
| `PUT` | puts something there, or in the place of what stands there. With `If-Match` only when nothing newer has come, and with `If-None-Match: *` only when nothing is there. The answer has the new `ETag`, and `{ "room": 97 }` when it was written: so many percent of the hub are still free |
| `DELETE` | takes it away |
| `POST /api/maps/<address>/opened` | says that somebody has the map on their screen, so it stays for two more years |

`PUT` and `DELETE` need the proof, as `Authorization: Bearer <proof>`. Some hubs also want a pass with a `PUT`, as `Hub-Pass`. Without them, nothing is even read.

A map stays for two years after somebody has opened it last, or sent it anew. A list stays for five years after it was used last.

What people ask at a map stands at `/api/questions/<address>`, with the address of the map. When the map goes, all of this goes with it, and a new version of the map changes nothing about it.

| Request | What it does | Which proof |
|---|---|---|
| `PUT` | lets people ask here. `Hub-Asks` and `Hub-Deletes` have the SHA-256 of the two proofs, in hexadecimal digits. When people could ask here with another link before, that one is thrown away, with everything that was asked | that the map is theirs |
| `DELETE` | throws away the link to ask, with everything that was asked. The map stays | that the map is theirs |
| `GET` | gives all of it, in the order in which it came: `{ "said": [{ "nth": 1, "at": "<question>", "locked": "…" }, { "nth": 2, "at": "<question>/<answer>", "locked": "…" }] }`, locked in base64. With the proof to delete, `"seen": 1` says up to which number whoever has sent the map has seen it | to ask, or to delete |
| `PUT …/<question>` and `PUT …/<question>/<answer>` | puts one piece there, and gives its number: `{ "nth": 2 }`. Sent twice, it stands there once. Nothing takes the place of another piece. What comes with the proof to delete is from whoever has sent the map, so it isn't new to them. With a question, `Hub-Takes-Back` can have the SHA-256 of the ticket for it, in hexadecimal digits. An answer has none | to ask, or to delete |
| `DELETE …/<question>` | deletes a question and its answers. With `If-Match: "2"` only as long as it has two answers | to delete |
| `DELETE …/<question>` with a ticket | takes a question back, as long as it has no answer. `Hub-Ticket` has the 44 letters | to ask |
| `POST …/seen/2` | says that whoever has sent the map has seen everything up to this number. A number is never given twice | to delete |

`PUT` without a name also needs the pass, when the hub has one. To ask, nobody needs it.

A map can have 100 open questions and 500 pieces, with 256 kB together.

A no comes with `{ "cannot": "…" }`, a sentence for whoever has asked:

| Number | When |
|---|---|
| 401 | there is no proof, or not the pass that this hub wants |
| 403 | the proof doesn't fit this address, or the ticket doesn't fit this question |
| 404 | nothing stands there. Nobody can ask at this map, or the question is gone |
| 409 | a hundred questions are open at this map, or there is no more room for what people say there. Also when something else has the name of this piece |
| 410 | we have taken it away, because somebody has reported it |
| 412 | something newer stands there, or something at all, where nothing should. Or the question has other answers by now, or one at all, when somebody wants to take it back |
| 413 | it is too large |
| 429 | it was too much in a short time, or on this day |
| 503 | the hub takes nothing now |
| 507 | the hub is full |

## What somebody could see

- **Whoever has the whole link** can open the map. That is what a link is for. It also means that whatever carries the link could: a mail, a chat, an AI that has got the link for you, or the list that some computers keep of what you have copied. Some of them open links by themselves, to look for bad ones. The link also stays in the list of pages that a browser has opened.
- **Whoever can read the file with your own key** can open all of your maps, change them, and take them back. Nobody can find that key by trying. But the file is plain text, so every program that you start can read it, as it can read your other files. On a Mac and on Linux no other person on that computer can. On Windows it has the same rights as all files in your home folder. The links to ask that others have sent you stand beside it, with the key for your tickets, and it is the same with them.
- **Whoever has a link to ask** can also see everything that was asked and answered with it, and write under any name. They can take back a question that they have asked themselves, as long as nobody has answered. Anything else they can't change or delete. When one of them wants to fill the place with nonsense, they can, until you throw that link away. Then everything that was asked there is gone, too.
- **Whoever uses the same browser later** finds the link in its list of pages. With a link to ask, the page also keeps in that browser the name that somebody has typed, what they have asked at this map, and how far they have read, so it can say what is new. The key for their tickets stays there, too, so whoever uses that browser later can take back what was asked in it. When somebody opens a map of their own from their list, the proof to delete stays there until that window is closed. With a link to read, the page keeps nothing.
- **Whoever has only the front of a link** can't read the map. They can see whether one stands there, how large it is, and when it changes. They can't see whether somebody has asked something.
- **The hub** sees how large a locked map is, and when it was sent and opened. Like every website, it sees from which address on the internet somebody comes. It doesn't get the key, and nobody tells it what the map is called, or whose it is. But when you send a map, take one back, or look at what you have sent, your computer asks for your list and for your maps right after each other. So whoever watches the hub in that moment could work out which maps belong together. It could give out an older version of a map, or none. A changed one can only come from somebody who also has the whole link. Of what people ask, it sees how many questions there are, how long each piece is, when it came, and which answers belong to which question. No ticket says that two questions are from the same person, but the address on the internet from which they come can. It could leave a piece out, or show them in another order. It can't change one, or put an answer under another question.
- **The company whose computers a hub runs on** may keep its own notes. For our hub that is Cloudflare. It keeps a part of all requests for at least a month: when something was asked for, at which address, and from where.
- **A program that writes the # of a link as `%23`** makes the browser send the key along, as a part of the address. The hub's page puts the # back at once, and the map opens. But then the key has been where it should never be: in the hub's hands for that moment, and perhaps in those notes.
- **Whoever can change the hub's page** could make it read the key, because the page opens the map in the browser of whoever has the link. If you don't want to believe that page, `npx system-map-wiki open` opens a link on your computer without it.

Nobody who looks for holes in such things for a living has looked at this one yet.

## When somebody has seen what they shouldn't

- **A link:** take the map back, and send it again. It gets a new link then, and the old one opens nothing.
- **A link to ask,** when they may still read the map: throw only that one away, with `npx system-map-wiki take-back 6Tn4GkB --to-ask`. The next one is another, and nobody can ask with the old one.
- **Your own key:** take back everything that you have sent, delete the file with the key, and send your maps again. You get a new key with the first one. And tell everybody who has one of the old links: whoever has seen the old key can still put something of their own at each of those addresses, and the old link would open it.

## When any of this changes

What is locked in another way gets another number in its first byte, and what was locked before stays readable. In [`tests/sent`](../tests/sent) stand maps as they were sent on earlier days, and what people asked at one, and every version has to open them. The texts for the keys never change: another key would mean another link.

## A hub of your own

Every program that answers these requests is one. Type its address once, with the first map from a computer, and it stands beside your key from then on: `npx system-map-wiki link --hub https://maps.our-team.example`. When it wants a pass, write it into that file as `"pass"`. A pass can be long, because nobody has to remember it.

Never give up the name under which it stood. Whoever has that name next could read the key of everybody who opens an old link.

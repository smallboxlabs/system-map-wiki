# What stands behind a link

`npx system-map-wiki link` locks a map on your computer, sends it to a hub, and gives you a link. Whoever has the link can open the map. You can make more links to the same map, each with a name: one only to read, another also to ask and answer. And each of them can end alone. This page says how that is done: for whoever wants to check it, open a map with a program of their own, or run a hub of their own. The code is in [`src/links`](../src/links), and tests hold it to these lines.

One sentence says how the work is divided: **the locks keep the hub out, and the hub keeps the people apart.** Everything is locked before it leaves your computer, so the hub can't read it. Who of those with a link may only read, and who may also ask, the hub looks after.

## A link

```
https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa#PhNBmk2vAVNU3AbWKavfGF
```

- **In front of the #** stands the hub, and an address there: 22 letters. The first 7 are by chance, and they are the short name of this map. The other 15 are made from the proof that the address is somebody's, so an address says itself whose it is. All links to one map have the same address.
- **Behind it** stands the secret of this one link: 16 bytes by chance, or 22 letters. A browser never sends to a server what stands behind a #. A link looks the same whether somebody can only read with it or also ask.
- Behind the secret there can be a place on the map, as in the wiki's own addresses: `…#PhNBmk2vAVNU3AbWKavfGF/arrows/save-this`.
- **When somebody opens a map of their own,** one more secret stands behind that, after a `~`: 22 letters. It is good for one week, for deleting what was asked. It is in no link that they give away, and the page takes it out of its address at once.
- Mails and chats put things into a link on its way, such as a slash or `?from=chat` in front of the #, or a full stop behind the secret. All of that is passed over.

Bytes are written in the letters `123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz`, which others call base 58: as one large number, and always with as many letters, so there can be a `1` or more in front. 16 bytes are 22 letters, and 32 bytes are 44.

## A locked map

| Bytes | What they are |
|---|---|
| the first one | `1`: the format that this page is about |
| the next 12 | by chance, and new every time |
| all others | the packed map, locked with AES-128-GCM. The key is [the key of the map](#who-gets-in), the IV is those 12 bytes, and the additional data is the first byte. The last 16 bytes are the tag |

Packed means gzip, and in it stands a text in UTF-8:

```json
{ "is": "map", "day": "2026-12-30", "number": 3, "toTry": true, "map": { "map.json": "…", "parts/desk.md": "…" }, "questions": { "how-long-mxmzv340.json": "…" } }
```

`number` says which version of the map this is. The first one is 1, and each one that goes to the same address has the next number.

`map` is the folder `system-map`, file by file, as [the format](format.md) says it, without what is only for the team: the address of its wiki, and its instructions. Only a map that is there to try has its instructions with it.

`questions` is the folder `.system-map-wiki`, and it is empty when somebody has left the questions out. Most of the time only the questions go along. Then `Somebody` stands in the place of every name, and in the place of every answer a sentence that says that it was left out. So whoever reads it knows that there is one.

`toTry` stands there only when whoever has sent the map wants people to try asking and answering in it. What they write stays on their own page then. The hub never gets it, and neither does whoever has sent the map.

Whoever finds something here that they don't know passes over it. When it is in the map itself, they show the rest, and say that something may be missing: [when the format changes](format.md#when-the-format-changes).

A map can have 500,000 letters and 500 files, and no file more than 40,000 letters. Locked, it can have 128 kB. Something small that unpacks to more than that isn't unpacked any further. These limits can go up one day, so whoever opens a link then reads that the map is larger than their version can open, and not that it is none.

## Who gets in

Beside each map the hub keeps a list of everybody who gets in there. Whoever has sent the map has the first line, and every link has one of its own. A line is a way in, and its name is 22 letters by chance.

**Each new key of a map is three keys by chance,** 16 bytes each: one for the map, one for what people ask, and one for the list. They have one number together, the `lock`. The first ones have the number 1. When a link ends, the map gets the next ones, so whoever had that link can't read anything new, not even when they get hold of what the hub keeps.

**In the box of a line** lie the keys for whoever comes that way:

```json
{ "map": "…", "ask": { "1": "…", "2": "…" }, "list": "…" }
```

`ask` stands there only when they may ask. It also has the older keys, by their numbers, as long as something is still locked with them. `list` stands only in the box of whoever has sent the map. The box is locked in the same way as a map. Its key is made from what somebody comes with, and behind the first byte the additional data has `<address>/<way>/<lock>`. So an older box never passes for a newer one.

**On the card of a line** stands what it is, for whoever has sent the map:

```json
{ "kind": "link", "may": 3, "until": 20850, "name": "For the accountant", "day": "2026-12-30", "secret": "…" }
```

`kind` is `owner`, `link` or `window`, and a window is what stands behind the `~`. `until` is the last day, in days since 1 January 1970, and `null` when there is none. `secret` is the one in the link, so whoever has sent the map finds all links again, on every computer with their key. The usual links have no `name`, and only a link has a `secret`. The card is locked in the same way, and its additional data has `<address>/<way>` behind the first byte.

**What a line may do** is one number, made of these: read 1, ask 2, change the map 4, make links 8, invite others 16, take the map back 32, change who gets in 64, everything that only whoever has sent it can do 128, and delete what others have asked 256. A link has 1, or 3. A window has 259. Whoever has sent the map has all of it, 511. A few of these numbers wait for something that isn't built yet.

The hub gets `may` and `until` as well, because it has to say no to somebody. But a program that writes the list anew takes both from the cards, and never from the hub. A line whose card it can't open gets no key. So the hub can't let in anybody who wasn't let in by whoever has sent the map.

**The first links had the key of the map in them,** because there were no lists yet. They open their maps as before: such a map has the `lock` 0, and the hub gives it to everybody who asks for its address. As soon as whoever has sent it does something with it, it gets a list. In it stands a line whose secret is that old key, so the old link stays good.

## What people ask at a link

What people ask and answer stands in the hub beside the map, piece by piece. Every piece has a name of 22 letters by chance. A question stands under its own name, and an answer under the question's name and its own one: `<question>/<answer>`.

Each piece is locked by itself, in the same way as a map. Its key is the one for asking, and the hub says the number of it with each piece. Behind the first byte the additional data has the place of the piece, `<question>` or `<question>/<answer>`. So nobody can put an answer under another question without the key, also not the hub. A locked piece can have 16 kB. This stands in a question:

```json
{ "id": "how-long-mxmzv340", "at": "arrows/save-this", "who": "Marta", "day": "2026-12-31", "version": 3, "words": "…" }
```

An answer has `who`, `day`, `version` and `words`. All of it means the same as in [the format](format.md#questions), and `id` is what the file of the question would be called.

Whoever reads it puts the questions that came along with the map and those at the link together. To answer one that came along, a copy of it is put at the link first. When the `id`, the place and the words are the same, the two are one question. When two different questions have the same `id`, both are shown.

Everybody who has a link to ask can write a piece, under any name and with anything in it. So nothing of it is taken for granted. A piece that can't be read is passed over, and the others are shown.

When somebody brings a map home with a link to ask, that link stands in their home folder, in the file `.system-map-wiki-links/<address>`. The project has only the address, in the file `.system-map-wiki/.ask`, because a project gets into git or to somebody else, and a link has a secret in it.

## The keys

Somebody has one key of their own, 32 bytes by chance, in the file `.system-map-wiki-key.json` in their home folder. It goes nowhere. A build that sends a map for a team finds a key of the team's at the same place. These are made from it with HKDF-SHA-256, without a salt, and with one of these texts as its info. `6Tn4GkB` is the short name of the map:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: changes maps/6Tn4GkB` | 32 | the proof that this map is theirs |
| `system-map-wiki: opens my box at maps/6Tn4GkB` | 16 | the key of their box there |
| `system-map-wiki: opens maps/6Tn4GkB` | 16 | the key of a map from before there were lists, and the secret in its first link |
| `system-map-wiki: the list` | 16 | its last 7 letters are the short name of the list of what they have sent |

Everybody who has a link makes two from the secret in it, in the same way:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: comes in` | 32 | the proof with which they come in |
| `system-map-wiki: opens the box` | 16 | the key of their box |

And from the key of a list comes the key for the cards. `WmTqL8dZcY3vNfJr5XeKpB` is the way in of whoever has written them:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: opens the cards of WmTqL8dZcY3vNfJr5XeKpB` | 16 | the key of every card that they have written |

Of a proof the hub keeps only the SHA-256 of its 44 letters. A proof is good for one address. It says nothing about the key that it was made from, or about another map of the same person.

**A ticket** takes one question back, as at a cloakroom. Whoever asks something has a key for that, 32 bytes by chance, which goes nowhere. In a browser it stays in that browser. In a terminal it stands in the home folder, in the file `.system-map-wiki-links/tickets`. It has nothing to do with somebody's own key, so whoever only asks needs none of those. The ticket is made from it in the same way as the keys above:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: takes back questions/6Tn4GkBybTYQUi2Vr2ZREa/WmTqL8dZcY3vNfJr5XeKpB` | 32 | the ticket for the question that stands at `WmTqL8dZcY3vNfJr5XeKpB`, at the map with this address |

With the question the hub gets only the SHA-256 of these 44 letters. Every question has another ticket, so none of them says which questions come from the same person. A ticket is good for nothing without a link to ask.

**An address** is the short name, and behind it the last 15 letters of a SHA-256: the one of the short name and the proof that the map is theirs, in letters, one written after the other. So the hub can tell from the address alone whether somebody may send the first map to it. Whoever wants to take the address of somebody else would have to find a proof that fits it. No quicker way is known than to try about 2^88 of them, and each try counts for that one address only.

**The list of what somebody has sent** is locked in the same way as a map. Its address, its key and its proof are made like those of an old map, with `lists/` in place of `maps/`. This stands in it:

```json
{ "is": "list", "maps": [{ "address": "6Tn4GkBybTYQUi2Vr2ZREa", "name": "…", "day": "2026-12-30", "number": 3, "lock": 1 }] }
```

A map that was sent before there were numbers has `"version"` in their place: the SHA-256 of the locked map, in hexadecimal digits. What a program doesn't know in the list, or at one of its maps, it writes back as it was: a newer one may need it.

In a project, the file `.system-map-wiki/.link` has two lines: the address, and the number of the version that this folder has. So a program can tell when a folder has an older version than the one that was sent last.

**What a computer remembers:** in the home folder, in `.system-map-wiki-sent/<address>.json`, stands for each map what the hub had when somebody has looked there last: the map and its list, locked as they are in the hub, and the numbers. Numbers only go up. So when a hub shows something older, because it has lost something or because it wants to, this computer notices. Then it puts the newest version there again, with everybody who got in. All links stay good, and those that had ended stay ended. When a hub has lost a map, and the list of what was sent with it, this computer still knows both. The list shows it as lost, and when it is sent again, all its links open it. Nothing of it can be read without somebody's own key, and it goes when the map is taken back.

**To try a program of your own:** from the key `HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu`, which belongs to nobody, and the short name `6Tn4GkB` come the proof `5Hac6rsqzVmk3BJf64QC5rCgCaW5bayUHgJWfXL7Zi4y`, the address `6Tn4GkBybTYQUi2Vr2ZREa` and the key of the box `FbsrL6tnA51EErWFcTkY53`. The secret in the first link would be `4hA3gDjHv5HPTZp6xE1aLT`. The list of what this key has sent stands at `aPitTR4rY1dn6hpcfUibEg`. From the secret `PhNBmk2vAVNU3AbWKavfGF` of a link come the proof `8yPyrqeHuSH1xnKCU2S3tGu6opfn7tvrn5ryz3epRAR4` and the key of its box `En5Km6fp2jyumPh8Lp15rN`. From the key `5QSgdDAhURi5RqonpkLMJG` of a list comes the key `UmzRjoLswL9fkMmKSPzcWk` for the cards of `WmTqL8dZcY3vNfJr5XeKpB`. When somebody asks with the first key, the ticket for the question `WmTqL8dZcY3vNfJr5XeKpB` at that address is `3x1NaBpbxshfTmhWPfxD2BBYnpfhHv4dTqM5hQbif4Zp`.

## What the hub is asked

Whoever comes shows their proof as `Authorization: Bearer <proof>`. Whoever isn't let in hears the same as where nothing stands: 404. So nobody learns from the hub whether a link has ended, was never one, or the map is gone. Only whoever has sent a map, and has taken it back, hears 410 when they ask for its list: then another computer of theirs knows that nothing was lost. Some hubs also want a pass, as `Hub-Pass`, from whoever sends a map or changes who gets in.

**A map** stands at `/api/maps/<address>`.

| Request | What it does |
|---|---|
| `GET` | gives the locked map, as `application/octet-stream`. The `ETag` is its SHA-256, in hexadecimal digits. `Hub-Number` says which version it is, `Hub-Lock` with which key it is locked, and `Hub-May` what whoever comes may do here. `Hub-Way` is their way in, and `Hub-Box` their box, in base64. Whoever may change who gets in also reads in `Hub-Changes` how often the map or its list has changed, and in `Hub-Due` a `1` when a new key is due |
| `HEAD` | gives the same without the map. Whoever may ask reads in `Hub-Questions` how many questions are open. Whoever has sent the map also reads in `Hub-New` how much has come since they have looked last. Neither of these two counts as a visit |
| `PUT` | puts the next version there, locked with the key of now. It needs `If-Match` with the `ETag` of the version whose place it takes, and in `Hub-Number` its own number, which is higher |
| `DELETE` | takes the map back, with everything that belongs to it. Nothing can stand at this address after that |
| `POST /api/maps/<address>/opened` | says that somebody has the map on their screen, so it stays for two more years |

**Who gets in** stands at `/api/maps/<address>/ways`, for whoever may change it.

| Request | What it does |
|---|---|
| `GET` | gives the whole list: `{ "version": "…", "number": 3, "lock": 1, "isDue": false, "ways": [{ "way": "…", "kind": "link", "belongs": "…", "by": "…", "proof": "…", "may": 3, "until": null, "box": "…", "card": "…", "lock": 1, "came": 2, "questions": 0 }], "locks": [1] }`. `version` is the SHA-256 of the locked map. `proof` is the SHA-256 of the proof, `belongs` the line without which this one is good for nothing: a window belongs to whoever has sent the map, and every other line to itself. `by` is the one that has made it. `came` says with which change, and `questions` how many have come this way and are still there. `locks` are the numbers of the keys with which something is locked that people have asked. The `ETag` is the number of changes. A map from before there were lists has an empty one, and `"0"` |
| `PUT` | puts the map and its whole list there, all of it or nothing: `{ "number": 3, "lock": 2, "locked": "…", "ways": [ … ] }`, the locked map in base64, and each line as above up to `card`. One of them is that of whoever has sent the map, with the proof that fits the address. It is how the first version comes, with `If-None-Match: *`, and how a map gets a new key, with `If-Match` and the `ETag` of the list. The `lock` has to be higher then. No window can be on it, so all of them end with a new key |
| `PUT …/ways/<way>` | puts one more line there, a link or a window: as above, and with `"lock"`, the number of the key in its box. A window ends after eight days at the latest, and the ten newest ones stay |
| `DELETE …/ways/<way>` | ends one, at once, and then a new key is due. With `Hub-With-Questions: yes` everything goes that was asked and answered this way |

A list can have 200 lines. A box can have 4,000 letters, and a card 2,000.

**What people ask** stands at `/api/questions/<address>`, for whoever may ask. When the map goes, all of this goes with it, and a new version of the map changes nothing about it.

| Request | What it does |
|---|---|
| `GET` | gives all of it, in the order in which it came: `{ "said": [{ "nth": 1, "at": "<question>", "lock": 1, "locked": "…" }, { "nth": 2, "at": "<question>/<answer>", "lock": 1, "locked": "…" }], "number": 3, "lock": 1, "way": "…", "box": "…" }`. `number` and `lock` are those of the map by now, and `way` and `box` are of whoever comes. So an open page notices a newer version, and a new key. Whoever has sent the map also gets the `way` of each piece, and in `"seen": 1` up to which number they have seen it |
| `PUT …/<question>` and `PUT …/<question>/<answer>` | puts one piece there, and gives its number: `{ "nth": 2 }`. `Hub-Lock` says with which key it is locked, and that has to be the one of now. Sent twice, it stands there once. Nothing takes the place of another piece. What comes from whoever has sent the map isn't new to them. With a question, `Hub-Takes-Back` can have the SHA-256 of the ticket for it, in hexadecimal digits. An answer has none |
| `DELETE …/<question>` | for whoever has sent the map: deletes a question and its answers. With `If-Match: "2"` only as long as it has two answers |
| `DELETE …/<question>` with a ticket | takes a question back, as long as it has no answer. `Hub-Ticket` has the 44 letters |
| `POST …/seen/2` | says that whoever has sent the map has seen everything up to this number. A number is never given twice |

A map can have 100 open questions and 500 pieces, with 256 kB together.

**The list of what somebody has sent** stands at `/api/lists/<address>`. `GET` gives it to whoever knows its address. `PUT` and `DELETE` need the proof that fits the address. With `If-Match` a `PUT` only does something when nothing newer has come, and with `If-None-Match: *` only when nothing is there.

What is sent twice does the same as once, so a line that breaks can be tried again. After a `PUT` of a map or of a list, `{ "room": 97 }` says how many percent of the hub are still free. A map stays for two years after somebody has opened it last, or sent it anew. A list stays for five years after it was used last.

A no comes with `{ "cannot": "…" }`, a sentence for whoever has asked:

| Number | When |
|---|---|
| 400 | something is missing, such as the number of a version, or it is no list that a hub could keep |
| 401 | there is no proof, or not the pass that this hub wants |
| 403 | with this proof somebody may read the map, but not do this. Or the proof doesn't fit the address, or the ticket doesn't fit the question |
| 404 | nothing stands there, nobody gets in this way, or the question is gone |
| 409 | a hundred questions are open at this map, or there is no more room for what people say there, or for one more way in. Also when something else has this name |
| 410 | we have taken it away, because somebody has reported it. Or the map was taken back, and whoever has sent it asks who gets in there, or wants to put something there again |
| 412 | something newer stands there, or the map has another key by now. Or the question has other answers by now, or one at all, when somebody wants to take it back |
| 413 | it is too large |
| 429 | it was too much in a short time, or on this day |
| 503 | the hub takes nothing now |
| 507 | the hub is full |

## What somebody could see

- **Whoever has the whole link** can open the map. That is what a link is for. It also means that whatever carries the link could: a mail, a chat, an AI that has got the link for you, or the list that some computers keep of what you have copied. Some of them open links by themselves, to look for bad ones. The link also stays in the list of pages that a browser has opened.
- **Whoever had a link that has ended** has seen what was there until then, and perhaps kept a copy. From the hub they get nothing any more. The map and everything that comes after it has another key, and that one never was in their box.
- **Whoever can read the file with your own key** can open all of your maps, change them, and take them back. Nobody can find that key by trying. But the file is plain text, so every program that you start can read it, as it can read your other files. On a Mac and on Linux no other person on that computer can. On Windows it has the same rights as all files in your home folder. The links to ask that others have sent you stand beside it, with the key for your tickets, and it is the same with them.
- **Whoever has a link to ask** can also see everything that was asked and answered at this map, with whichever link, and write under any name. They can take back a question that they have asked themselves, as long as nobody has answered. Anything else they can't change or delete. When one of them wants to fill the place with nonsense, they can, until you end that link. You can let everything go with it that was asked with it.
- **Whoever uses the same browser later** finds the link in its list of pages. With a link to ask, the page also keeps in that browser the name that somebody has typed, what they have asked at this map, and how far they have read, so it can say what is new. The key for their tickets stays there, too, so whoever uses that browser later can take back what was asked in it. When somebody opens a map of their own from their list, that window can delete what was asked until it is closed, and for one week at the most. With a link to read, the page keeps nothing.
- **Whoever has only the front of a link** learns nothing from the hub, not even whether a map stands there. Only a map from before there were lists is given to them, locked.
- **The hub** sees how large a locked map is, and when it was sent and opened. It sees how many ways in there are, what each of them may do and until when, and which of them somebody has come by. It doesn't see their names. Like every website, it sees from which address on the internet somebody comes. It doesn't get a key, and nobody tells it what the map is called, or whose it is. But when you send a map, take one back, or look at what you have sent, your computer asks for your list and for your maps right after each other. So whoever watches the hub in that moment could work out which maps belong together. It could give out an older version of a map, or none. Your own computer notices that when you look at your maps, and somebody with a link can only tell by the number and the day. A changed map can only come from somebody who has its key. Of what people ask, it sees how many questions there are, how long each piece is, when and by which link it came, and which answers belong to which question. No ticket says that two questions are from the same person, but the address on the internet from which they come can. It could leave a piece out, or show them in another order. It can't change one, or put an answer under another question.
- **A hub that is on somebody's side** could let them in with a link that has ended. Then they read what they could read before. They could also read what was asked until then, and nothing that came after it.
- **The company whose computers a hub runs on** may keep its own notes. For our hub that is Cloudflare. It keeps a part of all requests for at least a month: when something was asked for, at which address, and from where.
- **A program that writes the # of a link as `%23`** makes the browser send the secret along, as a part of the address. The hub's page puts the # back at once, and the map opens. But then the secret has been where it should never be: in the hub's hands for that moment, and perhaps in those notes.
- **Whoever can change the hub's page** could make it read the secret, because the page opens the map in the browser of whoever has the link. If you don't want to believe that page, `npx system-map-wiki open` opens a link on your computer without it.

Nobody who looks for holes in such things for a living has looked at this one yet.

## When somebody has seen what they shouldn't

- **A link:** end that one, with `npx system-map-wiki links 6Tn4GkB --end "For the accountant"`. It opens nothing from then on, and all others stay as they are. What somebody has already read, nobody can take back.
- **The usual link,** which has no name: `--end "to read"` or `--end "to ask"`. The next time you ask for it you get another one.
- **Your own key:** take back everything that you have sent, delete the file with the key, and send your maps again. You get a new key with the first one, and new addresses. Nothing can stand at the old ones any more, so tell everybody who has one of the old links.

## When any of this changes

What is locked in another way gets another number in its first byte, and what was locked before stays readable. In [`tests/sent`](../tests/sent) stand maps as they were sent on earlier days, and what people asked at one, and every version has to open them. The texts for the keys never change: another key would mean another link.

## A hub of your own

Every program that answers these requests is one. Type its address once, with the first map from a computer, and it stands beside your key from then on: `npx system-map-wiki link --hub https://maps.our-team.example`. When it wants a pass, write it into that file as `"pass"`. A pass can be long, because nobody has to remember it.

Never give up the name under which it stood. Whoever has that name next could read the key of everybody who opens an old link.

# What stands behind a link

`npx system-map-wiki link` locks a map on your computer, sends it to a hub, and gives you a link. Whoever has the link can open the map. This page says how that is done: for whoever wants to check it, open a map with a program of their own, or run a hub of their own. The code is in [`src/links`](../src/links), and tests hold it to these lines.

## A link

```
https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa#4hA3gDjHv5HPTZp6xE1aLT
```

- **In front of the #** stands the hub, and an address there: 22 letters. The first 7 are by chance, and they are the short name of this map. The other 15 are made from the proof that the address is somebody's, so an address says itself whose it is.
- **Behind it** stands the key: 16 bytes, or 22 letters. A browser never sends to a server what stands behind a #.
- Behind the key there can be a place on the map, as in the wiki's own addresses: `…#4hA3gDjHv5HPTZp6xE1aLT/arrows/save-this`.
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

## The keys

Somebody has one key of their own, 32 bytes by chance, in the file `.system-map-wiki-key.json` in their home folder. It goes nowhere. A build that sends a map for a team finds a key of the team's at the same place. Every other key is made from it with HKDF-SHA-256, without a salt, and with one of these texts as its info. `6Tn4GkB` is the short name of the map:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: opens maps/6Tn4GkB` | 16 | the key in the link to this map |
| `system-map-wiki: changes maps/6Tn4GkB` | 32 | the proof that this map is theirs |
| `system-map-wiki: the list` | 16 | its last 7 letters are the short name of the list of what they have sent |

**An address** is the short name, and behind it the last 15 letters of a SHA-256: the one of the short name and the proof in letters, one written after the other. So the hub can tell from the address alone whether a proof fits it. It has to remember nobody, and when a map is gone, nothing of it has to stay there. Whoever wants to change a map of somebody else would have to find a proof that fits its address. No quicker way is known than to try about 2^88 of them, and each try counts for that one address only.

A proof is good for one address. It says nothing about the key that it was made from, or about another map of the same person.

**The list** is locked in the same way as a map. Its address, its key and its proof are made like those of a map, with `lists/` in place of `maps/`. This stands in it:

```json
{ "is": "list", "maps": [{ "address": "6Tn4GkBybTYQUi2Vr2ZREa", "name": "…", "day": "2026-12-30", "version": "…" }] }
```

`version` is the SHA-256 of the locked map that was sent last, in hexadecimal digits. So a program can tell when something else stands there, and when a folder has an older version than the one that was sent last. For that, the file `.system-map-wiki/.link` in a project has two lines: the address, and the version that this folder has. What a program doesn't know in the list, or at one of its maps, it writes back as it was: a newer one may need it.

**To try a program of your own:** from the key `HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu`, which belongs to nobody, and the short name `6Tn4GkB` come the key `4hA3gDjHv5HPTZp6xE1aLT`, the proof `5Hac6rsqzVmk3BJf64QC5rCgCaW5bayUHgJWfXL7Zi4y` and the address `6Tn4GkBybTYQUi2Vr2ZREa`. The list of this key stands at `aPitTR4rY1dn6hpcfUibEg`.

## What the hub is asked

A map stands at `/api/maps/<address>`, and a list at `/api/lists/<address>`.

| Request | What it does |
|---|---|
| `GET` | gives what stands there, as `application/octet-stream`. The `ETag` is its SHA-256, in hexadecimal digits |
| `HEAD` | says whether something stands there, with the same `ETag`. Neither of these two counts as a visit |
| `PUT` | puts something there, or in the place of what stands there. With `If-Match` only when nothing newer has come, and with `If-None-Match: *` only when nothing is there. The answer has the new `ETag`, and `{ "room": 97 }` when it was written: so many percent of the hub are still free |
| `DELETE` | takes it away |
| `POST /api/maps/<address>/opened` | says that somebody has the map on their screen, so it stays for two more years |

`PUT` and `DELETE` need the proof, as `Authorization: Bearer <proof>`. Some hubs also want a pass with a `PUT`, as `Hub-Pass`. Without them, nothing is even read.

A map stays for two years after somebody has opened it last, or sent it anew. A list stays for five years after it was used last.

A no comes with `{ "cannot": "…" }`, a sentence for whoever has asked:

| Number | When |
|---|---|
| 401 | there is no proof, or not the pass that this hub wants |
| 403 | the proof doesn't fit this address |
| 404 | nothing stands there |
| 410 | we have taken it away, because somebody has reported it |
| 412 | something newer stands there, or something at all, where nothing should |
| 413 | it is too large |
| 429 | it was too much in a short time, or on this day |
| 503 | the hub takes nothing now |
| 507 | the hub is full |

## What somebody could see

- **Whoever has the whole link** can open the map. That is what a link is for. It also means that whatever carries the link could: a mail, a chat, an AI that has got the link for you, or the list that some computers keep of what you have copied. Some of them open links by themselves, to look for bad ones. The link also stays in the list of pages that a browser has opened.
- **Whoever can read the file with your own key** can open all of your maps, change them, and take them back. Nobody can find that key by trying. But the file is plain text, so every program that you start can read it, as it can read your other files. On a Mac and on Linux no other person on that computer can. On Windows it has the same rights as all files in your home folder.
- **Whoever has only the front of a link** can't read the map. They can see whether one stands there, how large it is, and when it changes.
- **The hub** sees how large a locked map is, and when it was sent and opened. Like every website, it sees from which address on the internet somebody comes. It doesn't get the key, and nobody tells it what the map is called, or whose it is. But when you send a map, take one back, or look at what you have sent, your computer asks for your list and for your maps right after each other. So whoever watches the hub in that moment could work out which maps belong together. It could give out an older version of a map, or none. A changed one can only come from somebody who also has the whole link.
- **The company whose computers a hub runs on** may keep its own notes. For our hub that is Cloudflare. It keeps a part of all requests for at least a month: when something was asked for, at which address, and from where.
- **A program that writes the # of a link as `%23`** makes the browser send the key along, as a part of the address. The hub's page puts the # back at once, and the map opens. But then the key has been where it should never be: in the hub's hands for that moment, and perhaps in those notes.
- **Whoever can change the hub's page** could make it read the key, because the page opens the map in the browser of whoever has the link. If you don't want to believe that page, `npx system-map-wiki open` opens a link on your computer without it.

Nobody who looks for holes in such things for a living has looked at this one yet.

## When somebody has seen what they shouldn't

- **A link:** take the map back, and send it again. It gets a new link then, and the old one opens nothing.
- **Your own key:** take back everything that you have sent, delete the file with the key, and send your maps again. You get a new key with the first one. And tell everybody who has one of the old links: whoever has seen the old key can still put something of their own at each of those addresses, and the old link would open it.

## When any of this changes

What is locked in another way gets another number in its first byte, and what was locked before stays readable. In [`tests/sent`](../tests/sent) stand maps as they were sent on earlier days, and every version has to open them. The three texts for the keys have no number, and never change: another key would mean another link.

## A hub of your own

Every program that answers these requests is one. Type its address once, with the first map from a computer, and it stands beside your key from then on: `npx system-map-wiki link --hub https://maps.our-team.example`. When it wants a pass, write it into that file as `"pass"`. A pass can be long, because nobody has to remember it.

Never give up the name under which it stood. Whoever has that name next could read the key of everybody who opens an old link.

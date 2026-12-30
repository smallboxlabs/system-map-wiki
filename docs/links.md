# What stands behind a link

`npx system-map-wiki link` locks a map on your computer, sends it to a hub, and gives you a link. Whoever has the link can open the map. This page says how that is done: for whoever wants to check it, open a map with a program of their own, or run a hub of their own. The code is in [`src/links`](../src/links), and tests hold it to these lines.

## A link

```
https://systemmapwiki.me/6Tn4GkB2eHcSVRSQ5zbmNZ#BQciwU3iSS9Pna4Bf952B6
```

- **In front of the #** stands the hub, and an address there: 16 bytes by chance.
- **Behind it** stands the key: 16 bytes. A browser never sends to a server what stands behind a #.
- Behind the key there can be a place on the map, as in the wiki's own addresses: `…#BQciwU3iSS9Pna4Bf952B6/arrows/save-this`.

Bytes are written in the letters `123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz`, which others call base 58: as one large number, and always with as many letters, so there can be a `1` or more in front. 16 bytes are 22 letters, and 32 bytes are 44.

## A locked map

| Bytes | What they are |
|---|---|
| the first one | `1`: the format that this page is about |
| the next 12 | by chance, and new every time |
| all others | the packed map, locked with AES-128-GCM. The key is the one in the link, the IV is those 12 bytes, and the additional data is the first byte. The last 16 bytes are the tag |

Packed means gzip, and in it stands a text in UTF-8:

```json
{ "is": "map", "day": "2026-12-30", "map": { "map.json": "…", "parts/desk.md": "…" }, "questions": { "how-long-mxmzv340.json": "…" } }
```

`map` is the folder `system-map`, file by file, as [the format](format.md) says it, without the address of the team's wiki. `questions` is the folder `.system-map-wiki`, and it is empty when somebody has left the questions out. Whoever finds something here that they don't know passes over it.

A map can have a million letters and a thousand files, and 256 kB when it is locked. Something small that unpacks to more than that isn't unpacked any further.

## The keys

Somebody has one key of their own, 32 bytes by chance, in the file `.system-map-wiki-key.json` in their home folder. It goes nowhere. Every other key is made from it with HKDF-SHA-256, without a salt, and with one of these texts as its info:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki 1: opens <address>` | 16 | the key in the link to this address |
| `system-map-wiki 1: changes <address>` | 32 | the proof that this address is theirs |
| `system-map-wiki 1: the list` | 16 | the address of the list of what they have sent |

The hub gets the proof, and keeps only its SHA-256. A proof is good for one address, and says nothing about the key that it was made from, or about another map of the same person.

The list is locked in the same way as a map, and its key and its proof are made with the same two lines, from its own address. In it stands `{ "is": "list", "maps": [{ "address": "…", "name": "…", "day": "2026-12-30" }] }`.

To try a program of your own: from the key `HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu`, which belongs to nobody, and the address `6Tn4GkB2eHcSVRSQ5zbmNZ` come the key `BQciwU3iSS9Pna4Bf952B6` and the proof `892Qv1gPNqnwWhzLumSfsYkEVy1nTMSTa7BjYrhvd5an`. Its list stands at `L9VmcmZo1RMR4shG6vpF89`.

## What the hub is asked

A map stands at `/api/maps/<address>`, and a list at `/api/lists/<address>`.

| Request | What it does |
|---|---|
| `GET` | gives what stands there, as `application/octet-stream`. The `ETag` is another one whenever something else stands there |
| `HEAD` | says whether something stands there. Neither of these two counts as a visit |
| `PUT` | puts something there, or in the place of what stands there. With `If-Match` only when nothing newer has come, and with `If-None-Match: *` only when nothing is there |
| `DELETE` | takes it away |
| `POST /api/maps/<address>/opened` | says that somebody has the map on their screen, so it stays for two more years |

`PUT` and `DELETE` need the proof, as `Authorization: Bearer <proof>`. The first proof that comes with an address is the one that counts there, also when nothing stands there any more: so nobody who still has an old link can put something else at its address. Some hubs also want a pass with a `PUT`, as `Hub-Pass`. A no comes with `{ "cannot": "…" }`, a sentence for whoever has asked: 401 without a proof or a pass, 403 with the wrong one, 404 when nothing stands there, 410 when we have taken it away, because somebody has reported it, 412 when something newer stands there, 413 when it is too large, 429 when it was too much in a short time, 503 when the hub takes nothing now, and 507 when it is full.

## What somebody could see

- **Whoever has the whole link** can open the map. That is what a link is for. It also means that the program which carries it could: a mail or a chat, and what looks at links there to find bad ones. It stays in the list of pages that a browser has opened.
- **The hub** sees how large a locked map is, and when it was sent and opened. Like every website, it sees from which address on the internet somebody comes. It doesn't get the key, and doesn't know what the map is called, or whose it is. But when you look at your list, your computer asks whether each of your maps is still there. Whoever watches the hub at that moment could see that these belong together. It could give out an older version of a map, or none, and never a changed one.
- **Whoever can change the hub's page** could make it read the key, because the page opens the map in the browser of whoever has the link. If you don't want to believe that page, `npx system-map-wiki open` opens a link on your computer without it.

Nobody who looks for holes in such things for a living has looked at this one yet.

## When any of this changes

It gets another number in the first byte, and what was locked before stays readable. In [`tests/sent`](../tests/sent) stand maps as they were sent on earlier days, and every version has to open them.

## A hub of your own

Every program that answers these requests is one. Type its address once, with the first map from a computer, and it stands beside your key from then on: `npx system-map-wiki link --hub https://maps.our-team.example`. When it wants a pass, write it into that file as `"pass"`.

# What stands behind a link

`npx system-map-wiki link` locks a map on your computer, sends it to a hub, and gives you a link. "Share" in the wiki on your own computer does the same, in a window of its own. Whoever has the link can open the map. You can make more links to the same map, each with a name: one only to read, another also to ask and answer. And each of them can end alone. You can also invite people. Each of them gets a place on the list of that map, with a key of their own and a name that nobody else can use there. This page says how that is done: for whoever wants to check it, open a map with a program of their own, or run a hub of their own. The code is in [`src/links`](../src/links), and tests hold it to these lines.

One sentence says how the work is divided: **the locks keep the hub out, and the hub keeps the people apart.** Everything is locked before it leaves your computer, so the hub can't read it. Which of those who get in may only read, and who may also ask or change the map, the hub looks after.

## A link

```
https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa#PhNBmk2vAVNU3AbWKavfGF
```

- **In front of the #** stands the hub, and an address there: 22 letters. The first 7 are by chance, and they are the short name of this map. The other 15 are made from the proof that the address is somebody's, so an address says itself whose it is. All links to one map have the same address.
- **Behind it** stands the secret of this one link: 16 bytes by chance, or 22 letters. A browser never sends to a server what stands behind a #. A link looks the same whether somebody can only read with it or also ask.
- Behind the secret there can be a place on the map, as in the wiki's own addresses: `…#PhNBmk2vAVNU3AbWKavfGF/arrows/save-this`. At `…#PhNBmk2vAVNU3AbWKavfGF/sm` the whole map stands as plain text. Only a browser can open it there: a program that fetches the address gets the page, and no map. At `…#PhNBmk2vAVNU3AbWKavfGF/smv` stands how somebody sees it now, as [a small file](#how-a-map-looks-as-a-small-file).
- At the very end a link can say how somebody should see the map: `…#PhNBmk2vAVNU3AbWKavfGF?junctions=1&signs=lines&green=guests&green=people`. It opens like that then, for whoever has it, and they can change it for themselves. What they have chosen on their own before stays as it was, and counts again at every link that says nothing of it. The button Share writes that there, when somebody wants it, and everybody else can write it, too:
  - `junctions=1`: arrows that arrive at the same side of a box meet at a small square.
  - `signs=lines`: a minus is a dotted line, and no plus or minus stands there. `signs=both`: it is dotted, and the signs stand there, too.
  - `words=0`: the words of every arrow with a plus or a minus are hidden, until somebody points at it.
  - `names=1`: a box that holds others has the names of all of them, however many there are.
  - `focus=desk`: only this box stands out, with its arrows and what is at their other ends, and the rest is pale. It can be an arrow or a story, too, each by the name of its file, or a whole group by the name that it has in `map.json`. When something else on the map has that name, too, `focus=groups/guests` says that the group is meant. `focus=1`: whatever somebody opens stands out.
  - `circle=save-this`: a circle stands out, where arrows with a plus or a minus lead back to where they began. It is the shortest one through the arrow with this name.
  - `whole=1`: the whole picture is there at once, however small it has to be for that.
  - `green=guests`: the boxes of the group `guests` are green. The names of the groups stand in the map's `map.json`. The other colours are `pink`, `blue`, `yellow` and `violet`, and each of them can stand there several times.
  - `signs=signs` alone: the map is plain, however somebody likes to see it. A group that isn't on the map, and everything else that isn't known, is passed over. The same can stand at the end of every address in the wiki itself, such as `/arrows/save-this?junctions=1`.
- **An invitation** has a longer secret: 32 bytes, or 44 letters. So everybody can tell what it is. It works once, and for a week.
- **When somebody opens a map from their own list,** one more secret stands behind that, after a `~`: 22 letters. It is good for one week, and in that window they ask and answer as the one that they are on the list. It is in no link that they give away, and the page takes it out of its address at once. Whoever doesn't know all links to the map has only this secret, so nothing stands between the # and the `~`. When the map asks for [the login of a company](#the-login-of-a-company), a third part can stand behind another `~`, such as `~51234.` and 22 more letters. It says where the app waits on the computer that has opened this window.
- Mails and chats put things into a link on its way, such as a slash or `?from=chat` in front of the #, or a full stop behind the secret. All of that is passed over.

### How a map looks, as a small file

The same can stand in a file of its own, such as `booking-a-meeting-room.smv`. So one map can be shown in many ways, and none of them needs a copy of it. The page writes such a file, and another program or an AI can write one, too. It is JSON:

```json
{
  "map": "https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa",
  "name": "Booking a meeting room",
  "appearance": {
    "junctions": true,
    "arrowStyle": "dotted-lines",
    "arrowWords": true,
    "boxNames": false,
    "groupColours": { "guests": "green", "people": "green" },
    "focus": "desk",
    "circle": null,
    "wholePicture": false
  }
}
```

- `map` is the address without its secret, so nobody can open the map with this file. Whoever writes one can put a whole link there. Then the file opens that map, and is to be kept as safe as the link. It is `null` for a map that stands nowhere but in a file.
- `name` is what the map is called.
- `appearance` says what the end of a link can say, in other words: `arrowStyle` is `explicit-signs`, `dotted-lines` or `both`, `arrowWords` stands for `words`, `boxNames` for `names`, `groupColours` has the colour of each group, and `wholePicture` stands for `whole`.
- Everything but `appearance` can be left out. What a file doesn't say is plain, and what isn't known is passed over.
- It opens under "How it looks" beside any map, and at `/open`. There the map opens that it names. When only the secret is missing, the page asks for the link.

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

`map` is the folder `system-map`, file by file, as [the format](format.md) says it, without what is only for the team: the address of its wiki, its instructions, how somebody knows a sentence, and whatever else no page shows. Only a map that is there to try has its instructions with it.

`questions` is the folder `.system-map-wiki`, and it is empty when somebody has left the questions out. Most of the time only the questions go along. Then `Somebody` stands in the place of every name, and in the place of every answer a sentence that says that it was left out. So whoever reads it knows that there is one.

`toTry` stands there only when whoever has sent the map wants people to try asking and answering in it. What they write stays on their own page then. The hub never gets it, and neither does whoever has sent the map.

`inside` stands there only when links lie in boxes of this map: [a map inside another one](#a-map-inside-another-one).

Whoever finds something here that they don't know passes over it. When it is in the map itself, they show the rest, and say that something may be missing: [when the format changes](format.md#when-the-format-changes).

A map can have 500,000 letters and 500 files, and no file more than 40,000 letters. Locked, it can have 128 kB. Something small that unpacks to more than that isn't unpacked any further. These limits can go up one day, so whoever opens a link then reads that the map is larger than their version can open, and not that it is none. With more files than that, or a longer one, they read that perhaps the newest version can open it.

### A map inside another one

A box can have [a map of its own](format.md#a-box-with-a-map-of-its-own), which somebody else keeps. The files say only its address, and that opens nothing. A link to it can lie in the box, so that everybody who can read the outer map can look inside. It stands beside the files, under the page of its box:

```json
{ "is": "map", "day": "2027-01-02", "number": 4, "map": { "…": "…" }, "questions": {}, "inside": { "parts/payments": "https://systemmapwiki.me/…#…" } }
```

- **It is an ordinary link of the other map,** to read, or also to ask. So it has a line of its own on the list of that map, with a name, and whoever looks after that list can end it alone.
- **It lies only in the locked map.** It stands in no folder, in no file that somebody saves, and nowhere on a computer.
- **It goes along with the next version,** whoever sends that one, as long as the box still leads to the same address.
- **It counts only when it leads where the box says,** and to the same hub as the outer map. An invitation there is passed over, and so is a link with a window behind it. A page opens it only when somebody clicks.
- **Without a link in the box** everybody gets in with what they may do at the other map themselves, and nobody with the rights of whoever has drawn the box. In a browser that is the page with all of their maps: with an address behind its #, it opens that map when it is one of theirs. In the wiki on somebody's own computer, the app asks the hub with their key. In a wiki that others can open, only the link in the box counts, because that key belongs to whoever has started it.
- **When somebody has opened the outer map from their own maps,** their own place comes first, also when a link lies in the box. The page can't know whether they have one. So it goes to the page with all of their maps, with the whole link behind its #, and that page opens the link for whoever has no place there.

## Locked for one person

A map, and what lies in the box of a link, is locked with a key that both sides know. What is only for one person is locked with one half of a key of theirs. Everybody who may lock something for them knows that half, and only their other half opens it. It is done as [RFC 9180](https://www.rfc-editor.org/rfc/rfc9180) describes it (HPKE), with X25519, HKDF-SHA-256 and AES-128-GCM, in the mode with a shared secret (`mode_psk`). `info` and `psk_id` are both `system-map-wiki`.

| Bytes | What they are |
|---|---|
| the first one | `2`: the format of this section |
| the next 32 | `enc`, the half that belongs to this one time |
| all others | what is locked, packed as a map is. The additional data is the first byte, and behind it the place where it belongs |

The shared secret is 32 bytes. The hub has never seen it, so it can't put something of its own there that would open.

## Who gets in

Beside each map the hub keeps a list of everybody who gets in there. The owner has the first line: that is whoever has sent the map, until they give it to somebody else. Every link has a line of its own, and so has every person whom somebody has let in. A line is a way in, and its name is 22 letters by chance.

**Each new key of a map is three keys by chance,** 16 bytes each: one for the map, one for what people ask, and one for the list. They have one number together, the `lock`. The first ones have the number 1. When a link ends, or somebody goes, the map gets the next ones. So they can't read anything new, not even when they get hold of what the hub keeps. When whoever has ended it looks after the list, their program makes the next ones, whatever the hub says. So does every other one that looks after the list, when the hub says that a new key is due, or when it has seen somebody there with the same `lock` who isn't there any more, or comes with another key now. Until one of them has come, a new version from somebody else still has the key from before.

**In the box of a line** lie the keys for whoever comes that way, and only those that they need:

```json
{ "map": "…", "ask": { "1": "…", "2": "…" }, "list": "…", "owner": "…", "cards": "…", "half": "…", "name": "Marta", "letter": { "called": "…", "from": "Anna" } }
```

- `map` is the key of the map, and it is always there.
- `ask` is there for whoever may ask. It also has the older keys, by their numbers, as long as something is still locked with them. There are at most thirty of these, or the boxes would get too long: a hub takes nothing new to ask or answer before one of them isn't needed any more.
- `list` is there for whoever looks after the list, and with it `owner`, the line of the owner. A card that says it is the owner's counts only there.
- `cards` is there for every other person: with it they open the cards of the links and invitations that they have made.
- `half` is there for the owner, for every person, and in an invitation: the open half with which they lock what they leave for whoever looks after the list.
- `name` is the one under which this person stands on the list. Their windows have it, too. `letter` is there only in an invitation.

The box of a link or an invitation is locked in the same way as a map, and its key is made from the secret in the link. The box of a person is locked [for them](#locked-for-one-person). So is the one of a window, and its two halves are made from its secret. So whoever looks after the list can lock the next keys for it, and never sees that secret. Behind the first byte the additional data has `<address>/<way>/<lock>`, so an older box never passes for a newer one.

**On the card of a line** stands what it is, for whoever looks after the list:

```json
{ "kind": "link", "may": 3, "until": 20850, "name": "For the accountant", "day": "2026-12-30", "secret": "…" }
```

`kind` is `owner`, `person`, `link`, `invitation`, `window` or [`browser`](#a-phone-or-another-browser), and a window is what stands behind the `~`. `until` is the last day, in days since 1 January 1970, and `null` when there is none. A link has its `secret`, so whoever has made it finds it again. An owner, a person, a window and a browser have `open` and `knows` instead: the open half of their key, and the shared secret with which something is locked for them. They also have `proof`, the SHA-256 of the proof with which they come, and the hub has to show the same one. Older cards don't say it. A person also has `"key": "in a browser"` when they have [only a browser](#somebody-who-has-only-a-browser). An invitation has its `secret`, `from` and `called`, and `place` when it leads to the line of somebody who is on the list already. The usual links have no `name`. A name has 60 letters at most, and whoever reads a longer one cuts it. The card is locked in the same way as a map, and its additional data has `<address>/<way>` behind the first byte. The cards of people have one key, which only whoever looks after the list has. So nobody writes a card for themselves. The card of a window or a browser is locked for whoever looks after the list, with the open `half`, and with a shared secret that is made from the `knows` of its person. So nobody can say of one that it belongs to somebody else.

**A window** stays when the map gets a new key. It is over after its week, when its person goes or gets another key, and when they may do less than it by now.

**What a line may do** is one number, made of these:

| | |
|---|---|
| 1 | read |
| 2 | ask and answer |
| 4 | change the map |
| 8 | make links |
| 16 | invite others |
| 32 | take the map back |
| 64 | look after the list: let people in, change what they may do, and end every line but the owner's |
| 128 | the map is theirs. For somebody else it means that the owner wants to give it to them |
| 256 | delete what others have asked |

A link has 1, or 3. The owner has all of it, 511. Whoever may change the map can also delete a question, because the map can have its answer by then. Whoever looks after the list has everything that they can take from others: 1, 2, 4, 8, 16, 64 and 256. Nobody can give more than they have, and 16, 32 and 64 only the owner gives.

The hub gets `may` and `until` as well, because it has to say no to somebody. But what counts for a program is what both say, the hub and the card. So the hub gives nobody a right by itself. A line whose card a program can't open gets no key with the next list. So the hub can't let in anybody whom nobody has let in. It is the same with a line on whose card stands what no program would write, such as rights that don't belong together, a secret that doesn't fit the proof, or an `open` with which nothing can be locked. Others have written most of the cards, the hub can't see what stands there, and it takes a list only as a whole. So otherwise one of them could keep everybody else from ever writing it again.

**The name of a person** stands in the hub, too, locked with the key for asking. Its additional data has `names/<way>` behind the first byte. Everybody who may ask reads it at what this person has said. It stays as long as something of theirs stands there, also when they have gone.

**The first links had the key of the map in them,** because there were no lists yet. They open their maps as before: such a map has the `lock` 0, and the hub gives it to everybody who asks for its address. As soon as whoever has sent it does something with it, it gets a list. In it stands a line whose secret is that old key, so the old link stays good.

### Saying yes to an invitation

Whoever opens an invitation gets its line and its box from the hub, and no map. So they read who invites them, to what, under which name and with which rights, before they say anything. An invitation can never do more than whoever has made it can at this moment, and it ends when that one goes. The next list that is written keeps no more of it than that, also when they can do more again later. And it has no invitation any more of somebody who can't invite others.

With their yes, their program sends three things: the proof that they show from now on, a box that it has made for them from what lay in the one of the invitation, and an answer. Of the proof the hub keeps only the SHA-256. It wants the proof itself, because others can know that SHA-256 from the list, and would say yes in the place of somebody else. It can also take less than the invitation allows, and says that with `may`. In one step the line of the invitation becomes theirs, and the secret in the invitation opens nothing any more. The hub keeps the SHA-256 of its proof. So whoever comes with it later reads that somebody has used it, and knows that they should ask. That holds as long as this person is on the list, and has used no newer one.

The answer is for whoever looks after the list:

```json
{ "proof": "…", "open": "…", "knows": "…", "day": "2026-12-31" }
```

It is locked with the open half of the list, and with a shared secret that is made from the one in the invitation. The additional data has `<address>/<way>/<lock>/answer` behind the first byte. The next program that looks after the list opens it, writes a card for this person, and gives the map a new key. The `proof` in it has to be the one that the hub shows. When their key lies in a browser, the answer says that, too, with `"key": "in a browser"`. When an answer doesn't open, the line goes, and whoever looks after the list reads whom they have to invite again.

**Several answers can wait at one place,** because people don't wait until somebody has looked after the list. They stand there one after the other, and the program reads them in that order, each with what the one before has left. When somebody says yes who is on the list already, and nobody can read that answer, or it comes from somebody else, it adds nothing. They stay who they were. So nobody loses their place by an invitation that no program can read.

**An invitation to a place that is there** gives somebody a new key who has lost theirs. They keep their name and what they have said, and may do what the invitation says. From then on their old key opens nothing, and their windows, their connected browsers and the invitations of theirs that nobody has used go with it. Only whoever looks after the list can make one, and there is none to the place of the owner. **Whoever is on the list already** and says yes with the same key keeps their line, and may do both.

**An address stands at one hub.** Somebody can get an invitation from another hub with the address of a map that they know: because they have sent it first, or because they are on its list. Their program doesn't say yes to that one, and shows nothing of theirs there. Otherwise a hub that somebody has made for this would hear the proof with which they come in at the right one.

**The map gets another owner** in three steps. The owner gives a person the 128. That person says yes, with their own proof. Then the owner writes a list on which that line is the owner's, and their own is a person's. The hub takes such a list only when both have said so.

### The spare key

The key on somebody's computers is made from a spare key: 16 bytes by chance. It is there to be written down, and then it lies on none of their computers any more. On paper it has 28 letters and digits in seven groups of four, such as `5QSF-DR7K-DH4B-3D8H-B16M-NNY8-54E8`. These are the 16 bytes as one large number, and behind it the first 10 bits of their SHA-256, which notice a mistake. The letters are `0123456789ABCDEFGHJKMNPQRSTVWXYZ`, which others call Crockford's base 32. An `O` counts as a zero, and an `I` or an `L` as a one. Two things are made from it, in the same way as [the other keys](#the-keys):

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: the key of my computers, 1` | 32 | their own key. When somebody has locked out a computer, the next one has a `2`. The one with a `0` is none of a computer: it only [finds the others](#another-spare-key) |
| `system-map-wiki: signs` | 32 | the closed half of a pair for signing (Ed25519). Their computers know only the open half |

**A place on a list can have a guard.** Then the hub gives it another key only when the spare key has signed for that. The guard is the SHA-256 of two texts, one written after the other: the open half for signing in base64, and a salt, which is made from their own key. So the hub has another guard at every map, and sees the open half only when somebody uses the spare key.

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: guards my place at https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa` | 32 | the salt, written in letters |

**When a computer is lost,** the spare key makes the next own key, and every place of theirs gets that one. It goes like a yes: the hub gets the SHA-256 of the new proof, a box with the same keys in it, and an answer for whoever looks after the list. This answer is locked with a shared secret that is made from the `knows` on their card, and its additional data has `<address>/<way>/<lock>/another key` behind the first byte. When there are several since the last list, they stand one after the other, and each is locked with the `knows` in the one before. The old key opens nothing from that moment on. Their windows and their connected browsers go, and so do the invitations of theirs that nobody has used. Their links stay.

These lines are signed, with nothing behind the last one. The last one is empty when the place gets no guard:

```
system-map-wiki: another key
<address>
<the SHA-256 of the proof until now>
<the SHA-256 of the new one>
<the new guard>
```

To give a map away, the owner needs the spare key as well when their place has a guard. Then the lines are `system-map-wiki: another owner`, the address, the way of the owner, the way of the next one, and the number of changes.

**It stays the same spare key only when it was on paper for thirty days.** Somebody has written it down, so it lies on no computer any more, and [their own list](#the-keys) says `"spare": "on paper"`. But whoever has found a computer could write that there, too, and could know the spare key. So every list of the last thirty days has to say it. Otherwise somebody gets another spare key in the same moment, and the one from before is good for nothing any more. It goes in the same way when they want another one because somebody has seen theirs.

**It always makes a key that it hasn't made before,** also when another computer of theirs has done the same already. That one goes out then, too, because nobody can tell which of them is the lost one. A map that couldn't be reached can still be at one of the keys before. So the app goes there with a row of them, from the oldest to the newest, and the spare key signs for each step. There are three steps at most before the last one.

**Nobody can hide a map from the spare key.** Whoever has found the computer has the key, so they can write on [the list of all maps](#the-keys) what they want, or delete it. So the app goes to every map that stood there in the last thirty days, because [the hub keeps that](#what-the-hub-is-asked), and to those that this computer remembers. It looks for each one at their own hub, and at the one that was named for it first. A map stands at one hub and never moves, so one that was named later is asked nothing, and can't say that a map has moved. When the list was ended, but this key still gets in at one of its maps, somebody else has ended it, and the spare key counts all the same. Of a name on the list the app reads 100 letters, so nobody fills it with one.

Somebody can also have written thousands of places there. So the app goes to 3,000 at most, and to twenty other hubs: first to those that still wait from the last time, then to those that only this computer remembers, and then in the order in which they were named.

**Nobody can keep the spare key out by breaking what lies at a place.** When somebody's box can't be opened any more, their place gets the new key all the same, with an empty box. When they look after the map, and this computer has seen it, the map and its list stand there again as this computer has seen them last. Everybody stays on it whose line in the hub is still the same. Whoever isn't there any more stays out, and whoever has another key by now has to be invited again. At the map of somebody else they are invited once more themselves.

After that, the new list has the maps at which they get in, each with the right hub, and those that still have to be reached. One that doesn't answer is asked again the next time, with the same signature. Whoever has found a computer on which the spare key still lay can be faster there. Then that one map is theirs, and somebody reads which one it is. When a map stands at another hub than their own, or when a hub says no each time, it ends after thirty days. Then the map goes from the list, and they read that whoever has the lost computer can still get in there.

Somebody else can have done things in their name until then, and only they can tell. So they read which links in their name are new, who has gone, who comes with another key, who else gets in at their maps, and at which maps they don't get in any more.

### Another spare key

Somebody can't find their spare key. So they make another one without it, and that one counts after thirty days, because whoever has found their computer could do the same. Until then a second guard waits at each of their places. It is made like the first one, with the same salt. From its day on either of the two spare keys can sign for another key there.

**On their own list** stands `"next": { "signer": "…", "from": 20848 }`: the open half for signing that the new one has, and the first day on which it counts, in days since 1 January 1970. So each of their computers puts that guard wherever it is missing, and takes away one that this list doesn't know. A place that comes later gets both guards at once, with the same day.

**The new spare key alone finds everything,** also before its day. The key with the number `0` that it makes is never used at a map. On its list stands only which key is the one of now, with the number and the open half that belong to that: `"before": { "key": "…", "nth": 1, "signer": "…" }`. The computers of somebody don't know this list, so whoever has found one can't change it. And it says `"spare": "on paper"` when they have written down the new one.

When the new one is typed after its day, every place gets the key with the number `1` that it makes, and the one from before opens nothing any more. When the one from before has locked out a computer in the meantime, the new one opens nothing. When only their list doesn't have it any more, because somebody else has written there, one map at which it waits is enough.

### A phone, or another browser

Somebody can connect browsers of their own, five at most. Such a browser shows all of their maps on one page. It can read and ask at each of them, and never more: the hub takes no line for one that could.

**It has a key of its own,** 32 bytes by chance. The browser makes that, and keeps it so that its page can use it and nobody can take it out. The computers of its person know it, too: it stands on [their own list](#the-keys).

**The two meet once,** at a place in the hub that only they know. The computer makes a pair of keys for this one time, and shows the open half as a link, and as a code to scan with the same link in it. Behind the # stand 44 letters:

```
https://my.systemmapwiki.me/#HVLfr4vSYubBJVVwoCBLqf48Eu2YJeajgLVTLaGK5VQ1
```

From these letters come the address of the place and its proof, in the same way as those of a list come from somebody's own key, and a shared secret. The browser leaves this there, and only when nothing is there yet:

```json
{ "is": "a browser", "key": "…", "number": "046213", "name": "Safari on an iPhone" }
```

It is [locked for the closed half](#locked-for-one-person) with that shared secret, and it belongs to the address of the place. `number` is six digits by chance. The browser shows it, and somebody types it at the computer. So whoever has seen the code and was faster gets nothing: the right browser shows no number then, and nobody types one. After three other numbers, or ten minutes, this place is good for nothing any more. What lies there goes as soon as the browser is connected.

**At each map it has a line of its own,** of the kind `browser`. The secret for that comes from its key and is made for this one hub and this one address, so nobody has to tell it to anybody. It works like the one of a window, also in a link: it stands behind the `~`. The last day is thirty days ahead, and the hub moves it when the browser comes. So no last day stands on its card. The line stays when the map gets a new key, and it goes when its person goes or gets another key. When it ends, the map needs a new key, unlike after a window: somebody may have found the phone.

**Its list** says which maps there are. It stands at `/api/lists/<address>`, and its address, its key and its proof are made from the key of the browser, like those of somebody's own list:

```json
{ "is": "browser", "name": "Safari on an iPhone", "day": "2026-12-31", "came": 20818, "maps": [{ "address": "…", "name": "…", "may": 3, "link": "…" }] }
```

The computers of its person write it whenever they look at their maps, so a map that was just sent stands there, too. The browser writes two things itself. One is `came`, the day on which it was there last, in days since 1 January 1970, and it does that once a week. The other is `null` in the place of a `link`, when it doesn't get in at that map any more. Then the next look of a computer lets it in again, or takes the map away. When this list is gone, somebody has disconnected the browser there. So the computers end its lines, and they do the same when it hasn't come for thirty days.

**Its page has an address of its own.** In our hub that is `https://my.systemmapwiki.me/`, and no map ever opens there. A browser keeps apart what the pages of two addresses have stored. So a map that somebody has made to do harm doesn't come near this key. In another hub the page stands at `/my`.

### Somebody who has only a browser

Whoever is invited needs no computer with System Map Wiki. When they open the invitation, the page of the hub sends them on to the page with somebody's own maps, because their key shouldn't lie where strangers' maps open. The whole link stands behind the # there, so the hub doesn't see it:

```
https://my.systemmapwiki.me/#https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa#<44 letters>
```

There they read what the invitation is for, and nothing happens before a click. The first yes makes [a spare key](#the-spare-key) in that browser, and their own key from it. The browser keeps the own key so that its page can use it and nobody can take it out. The spare key lies beside it as it stands on paper, until they have written it down and have typed its last four letters. Both are there before the hub hears the yes, and they stay when something goes wrong with it.

**With such a yes somebody can read and ask, and never more,** whatever the invitation allows: this page comes from the hub, and what it can't do with a key, nobody can make it do. Everybody who has to know that reads it. It stands as `"key": "in a browser"` on their own list, on their card, and in the answer. So a program that looks after a list gives this person nothing more, and says why.

**The spare key brings their maps to another browser.** They type it on the same page. When they have lost a phone, it takes the next own key at every map, as [on a computer](#the-spare-key), and the lost one opens nothing any more. Whoever hasn't had the spare key on paper for thirty days gets another one, because the first one can lie on the lost phone. The page takes only a spare key whose list says that it comes from a browser, or has said so in the last thirty days. With one of a computer it says that nobody should type that into a page.

**When they get System Map Wiki later,** they type the spare key on that computer. It takes the next own key, the browser is out, and nothing on their list says "in a browser" any more. From then on they can get more rights, and connect the browser as [any other one](#a-phone-or-another-browser).

## The login of a company

The owner of a map can say that it also asks for the login of their company, such as Microsoft Entra ID. Every login that speaks [OpenID Connect](https://openid.net/specs/openid-connect-core-1_0.html) can be one. How a company connects its own, step by step, stands in [company-login.md](company-login.md).

**Three things stay apart.** The login says who somebody is. The list says who gets in, and what they may do. And the key opens the map. So nobody gets in with a login alone, and at such a map a link or a place on the list alone isn't enough any more.

For which login a map asks goes along with its list, as `login`:

```json
{ "issuer": "https://login.example.com/the-company", "client": "…", "scope": "openid", "type": "code", "only": { "groups": "…" } }
```

- `issuer` is the address of the login, letter by letter as that one writes it itself.
- `client` is what the page of the hub is called there. There is no secret between the two.
- `scope` is what the page asks for, and `openid` is always in it.
- `type` says how this login answers a page: with a `code` that the page changes for the answer, or with the answer at once, the `id_token`.
- `only` is what the login has to say about somebody, besides that it knows them: at most five claims, each with its value. Some logins say a claim as a list, such as the groups that somebody is in. Then the value has to be one of them.

When a list comes without `login`, everything stays as it is. So a program that doesn't know it can't take it away by mistake. With `null` the map asks for none any more. Only the owner can change it or take it away. Where a map asks for none, whoever looks after the list can put one there, because their computer also [brings back what a hub has lost](#the-keys). The hub first asks that login what it says about itself. When it doesn't answer, nothing changes, because then nobody would get in any more.

**The owner doesn't have to sign in,** and neither do their own windows and browsers. They could also take the login away, and when it doesn't work any more, somebody has to be able to.

### How somebody signs in

Only a browser can do that.

1. The hub says no, with the number 401, and `Hub-Sign-In` names the server of the login. The page shows it with a button. Nothing happens before somebody clicks on it.
2. The page asks the hub where to go. The hub reads what the login says about itself, at `/.well-known/openid-configuration` behind its address. It gives the page the addresses from there, and a `nonce`: a number that is good for this place on the list or this link alone, in this browser, and for an hour or two.
3. The page makes a `state` and a `code_verifier` by chance. It keeps both in this window, with the address to which it wants to come back. Then it goes to the login, with the `state`, the `nonce`, and the SHA-256 of the `code_verifier`.
4. The login leads the browser back to `/back/` at the hub, and behind that stands something that belongs to this login alone. At Microsoft Entra ID it is the number of the directory, as it stands in the `issuer` between `https://login.microsoftonline.com/` and `/v2.0`. At every other login it is 22 letters, made from the first 16 bytes of the SHA-256 of the `issuer`. For `https://login.example.com/the-company` that is `/back/XnSsDRmTpJ65RafmEvFUar`. So every login has an address of its own there. Otherwise somebody who runs a login themselves could send people on to the one of your company, and would get what that one says about them. And no name of a login stands in it, because such an address looks as if the hub imitated that login, and a browser can stop people there. At this address stands a small page that never opens a map. It looks whether this sign-in began in this window and at this login. Then it changes the code for the answer, which is called an ID token. It is the only page of the hub that may ask another server for something.
5. The browser goes back to the map. The page there gives the ID token to the hub, with the proof of whoever comes. The hub checks it, writes down until when it counts, and throws it away.

**What the hub checks** is what [OpenID Connect wants](https://openid.net/specs/openid-connect-core-1_0.html#IDTokenValidation). The ID token is signed with one of the keys that this login gives out, as RS256, PS256 or ES256. It comes from this login, and was made for this page and no other one. It has the `nonce` of this sign-in. It isn't over, and no older than an hour. And it says what `only` wants. The clocks of the two can differ by five minutes.

### For whom it counts, and how long

- **It counts for the one browser in which somebody has done it,** and for the link or the place on the list with which they have come. The browser shows something there that it has made by chance for this map. So whoever gets a colleague to sign in for them has nothing of it. At one map a thousand browsers can have signed in at a time, and twenty of the same person. When more come, those go first whose time is over first. So nobody can sign the others out.
- **Somebody on the list can also let their computers in.** After a sign-in the hub gives the page a few letters that belong to it. When the app on a computer has opened this window, the page asks whether the sign-in should count there, too, and says whose computer that is. With a yes it leads the browser back to the app, with these letters behind a question mark. The app waits for that on its own computer, for twenty minutes, and brings the letters to the hub with the key of the place. So the hub knows then that both are the same person. This is needed once. From then on each sign-in of theirs counts at their whole place: on all of their computers, in their windows, and in the browsers that they have connected. And the place belongs to this account, so nobody else can sign in there any more, and a colleague can't keep a place open for somebody who has left. When somebody gets another account, whoever looks after the list [invites them to their own place](#saying-yes-to-an-invitation) once more.

**It counts for twelve hours** from when the login has said it. The hub writes down only the hour, so it can be a part of an hour less. In between it doesn't ask the login again. So whoever leaves the company gets in no more after twelve hours at the latest. When somebody shouldn't get in from this minute on, take them off the list, or end the link.

When the map asks for another login, or for none, the hub forgets everybody who has signed in, and to whom the places belong.

**Without a sign-in, whoever is on the list can look after their own place.** They can say yes to an invitation, see their own line, make and end windows and browsers of theirs, give their place another key or [another guard](#another-spare-key), and go. For everything else they hear 401, also when they want to take a map that its owner gives to them: from then on they wouldn't have to sign in any more. With a link they hear it for everything.

## What people ask at a link

What people ask and answer stands in the hub beside the map, piece by piece. Every piece has a name of 22 letters by chance. A question stands under its own name, and an answer under the question's name and its own one: `<question>/<answer>`.

Each piece is locked by itself, in the same way as a map. Its key is the one for asking, and the hub says the number of it with each piece. Behind the first byte the additional data has the place of the piece, `<question>` or `<question>/<answer>`. So nobody can put an answer under another question without the key, also not the hub. A locked piece can have 16 kB. This stands in a question:

```json
{ "id": "how-long-mxmzv340", "at": "arrows/save-this", "who": "Marta", "day": "2026-12-31", "version": 3, "words": "…" }
```

An answer has `who`, `day`, `version` and `words`. All of it means the same as in [the format](format.md#questions), and `id` is what the file of the question would be called.

Whoever reads it puts the questions that came along with the map and those at the link together. To answer one that came along, a copy of it is put at the link first, with `"isCopy": true` in it, so nobody seems to have asked what they have only brought there. When the `id`, the place and the words are the same, the two are one question. When two different questions have the same `id`, both are shown.

Everybody who has a link to ask can write a piece, under any name and with anything in it. So nothing of it is taken for granted. A piece that can't be read is passed over, and the others are shown.

**Whose name it is.** `who` is what somebody has typed, and nobody checks it. The hub says with each piece whether it came by a person on the list or by the owner. Then the name of a person comes from the list, whatever stands in `who`. Only an AI that stands behind `keptBy` of the map is named beside it, as "Claude, for Marta". So the page can put one of three things behind a name: "owner of the map", "invited", or "only typed, so it can be somebody else". The last one stands only where the name looks like that of somebody whom the hub knows, and who has written something there: a person on the list, or the owner. In what `questions` gives, `"by": "owner"`, `"by": "list"` and `"by": "typed"` say these three. This never comes from what somebody has written: when it stands in a piece, it is passed over.

When somebody brings a map home with a link to ask, that link stands in their home folder, in the file `.system-map-wiki-links/<address>`. The project has only the address, in the file `.system-map-wiki/.ask`, because a project gets into git or to somebody else, and a link has a secret in it.

## The keys

Somebody has one key of their own, 32 bytes, in the file `.system-map-wiki-key.json` in their home folder. It is made from [their spare key](#the-spare-key), and one from before there were any is 32 bytes by chance. It goes nowhere. A build that sends a map for a team finds a key of the team's at the same place. These are made from it with HKDF-SHA-256, without a salt, and with one of these texts as its info. `6Tn4GkB` is the short name of the map:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: changes maps/6Tn4GkB` | 32 | the proof of whoever sends a map for the first time. Its address is made from it. It names no hub, so they show it only at their own |
| `system-map-wiki: opens maps/6Tn4GkB` | 16 | the key of a map from before there were lists, and the secret in its first link |
| `system-map-wiki: the list` | 16 | its last 7 letters are the short name of their own list |

What somebody comes with to a map is made for this one hub and this one address:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: comes in at https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa` | 32 | their proof there. Only whoever has sent the map first shows the one above |
| `system-map-wiki: opens my box at https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa` | 32 | the closed half of their key there |
| `system-map-wiki: knows who fills my box at https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa` | 32 | the shared secret for what is locked for them there |

Everybody who has a link makes two from the secret in it, in the same way, and whoever has an invitation makes three:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: comes in` | 32 | the proof with which they come in |
| `system-map-wiki: opens the box` | 16 | the key of the box |
| `system-map-wiki: says yes` | 32 | the shared secret for the answer to an invitation |

The secret of a window makes the same proof, and two halves in place of the key of the box:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: opens my box` | 32 | the closed half |
| `system-map-wiki: knows who fills my box` | 32 | the shared secret for what is locked for this window |

A connected browser comes to each map with a secret like that. The first of these is made from its key, and the second one from the 44 letters with which it was connected:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: a window at https://systemmapwiki.me/6Tn4GkBybTYQUi2Vr2ZREa` | 16 | the secret with which it comes to this one map |
| `system-map-wiki: connects a browser` | 32 | the shared secret for what it leaves where it meets the computer |

And from the key of a list come the keys for the cards, and the closed half for the answers. `WmTqL8dZcY3vNfJr5XeKpB` is the way in of whoever has made a link or an invitation:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: opens the cards of WmTqL8dZcY3vNfJr5XeKpB` | 16 | the key of the cards of all links and invitations that they have made |
| `system-map-wiki: opens the cards of people` | 16 | the key of the cards of the owner and of all persons |
| `system-map-wiki: opens the answers` | 32 | the closed half for the answers |

From the `knows` on somebody's card come the shared secrets for what they leave there later:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: another key` | 32 | for the answer, when their place gets another key |
| `system-map-wiki: a way in of mine` | 32 | for the card of a window or a browser |

Of a proof the hub keeps only the SHA-256 of its 44 letters. A proof is good for one address. It says nothing about the key that it was made from, or about another map of the same person.

**A ticket** takes one question back, as at a cloakroom. Whoever asks something has a key for that, 32 bytes by chance, which goes nowhere. In a browser it stays in that browser. In a terminal it stands in the home folder, in the file `.system-map-wiki-links/tickets`. With a link it has nothing to do with somebody's own key, so whoever only asks needs none of those. Whoever asks in a terminal from their place on the list has tickets that are made from their own key. The ticket is made from it in the same way as the keys above:

| Info | Bytes | What it is |
|---|---|---|
| `system-map-wiki: takes back questions/6Tn4GkBybTYQUi2Vr2ZREa/WmTqL8dZcY3vNfJr5XeKpB` | 32 | the ticket for the question that stands at `WmTqL8dZcY3vNfJr5XeKpB`, at the map with this address |

With the question the hub gets only the SHA-256 of these 44 letters. Every question has another ticket, so none of them says which questions come from the same person. A ticket is good for nothing without a link to ask.

**An address** is the short name, and behind it the last 15 letters of a SHA-256: the one of the short name and the proof that the map is theirs, in letters, one written after the other. So the hub can tell from the address alone whether somebody may send the first map to it. Whoever wants to take the address of somebody else would have to find a proof that fits it. No quicker way is known than to try about 2^88 of them, and each try counts for that one address only.

**Somebody's own list** has the maps that they have sent, and those to which others have let them in. It is locked in the same way as a map. Its address, its key and its proof are made like those of an old map, with `lists/` in place of `maps/`. This stands in it:

```json
{ "is": "list", "me": "Anna", "number": 12, "maps": [{ "address": "6Tn4GkBybTYQUi2Vr2ZREa", "name": "…", "day": "2026-12-30", "number": 3, "lock": 1 }] }
```

The first `number` is the one of the list itself, and it goes up each time somebody writes it. `me` is the name under which they invite others. A map of somebody else also has `as`, their own name on the list there, and `hub` when it stands at another hub than theirs. A map that was sent before there were numbers has `"version"` in their place: the SHA-256 of the locked map, in hexadecimal digits. What a program doesn't know in the list, or at one of its maps, it writes back as it was: a newer one may need it. `browsers` are the ones that they have connected, each as `{ "key": "…", "name": "Safari on an iPhone", "day": "2026-12-31" }`. With `"isLeaving": true` they have disconnected it, and it goes from the list as soon as it is out at every map. `"spare": "on paper"` says that the spare key lies on none of their computers any more, and `"key": "in a browser"` that they have [only a browser](#somebody-who-has-only-a-browser). When their key is over, only a day stands in its list, as `"over": "2026-12-31"`. So a computer that was locked out can say what has happened.

In a project, the file `.system-map-wiki/.link` has two lines: the address, and the number of the version that this folder has. So a program can tell when a folder has an older version than the one that was sent last. As long as a version is on its way, a third line stands there, with a few letters that are made from it. When the line breaks before the hub has answered, they say later whether what stands there came from this folder.

**What a computer remembers:** in the home folder, in `.system-map-wiki-sent/<address>.json`, stands for each map what the hub had when somebody has looked there last: the map and its list, locked as they are in the hub, and the numbers. Numbers only go up. So when a hub shows something older, because it has lost something or because it wants to, this computer notices. Then it puts the newest version there again, with everybody who got in. All links stay good, and those that had ended stay ended. Only a computer of the owner can do that. Everybody else hears that the hub shows something older, and until the newest is back, nothing changes there from their computer. The same holds for the owner when a hub doesn't give them the whole list. The number of a version also stands inside the map, where no hub can change it. So a computer that has seen the newest version also notices when a hub gives an older one under its number, and the newest goes there again. Only a computer that has never seen it can't tell. When a hub has lost a map, and the list of what was sent with it, this computer still knows both. The list shows it as lost, and when it is sent again, all its links open it. Nothing of it can be read without somebody's own key, and it goes when the map is taken back.

Their own list stands beside these, as `list-<address>.json`, with the newest one that this computer has seen. When the hub shows one with a lower number, or none, that one goes there again. So a browser that they have disconnected doesn't come back with an older list. Here, too, only a computer that has never seen the newer one can't tell.

**To try a program of your own:** from the key `HyT2obQ8wfC59zWHnSGpMTg4DBx7mfZBzyFXPNTLiEcu`, which belongs to nobody, and the short name `6Tn4GkB` come the proof `5Hac6rsqzVmk3BJf64QC5rCgCaW5bayUHgJWfXL7Zi4y`, and the address `6Tn4GkBybTYQUi2Vr2ZREa`. The secret in the first link would be `4hA3gDjHv5HPTZp6xE1aLT`. The closed half for the box there, at `https://systemmapwiki.me`, is `Ft8b4UGaHckFhLEgJNhcP4MwXshbRLHL1h4srknXsyp5`, the open one `HVLfr4vSYubBJVVwoCBLqf48Eu2YJeajgLVTLaGK5VQ1`, and the shared secret `5TL2mRXEPnhx3XKa9yAN4cgGKayd7apxTqZTBVvqdJ73`. If somebody else had sent this map, the proof would be `198No1tRGKyYtrszCQwEde2dNU2HShUFbfQuhTWCTsdk`. The list of this key stands at `aPitTR4rY1dn6hpcfUibEg`. From the secret `PhNBmk2vAVNU3AbWKavfGF` of a link come the proof `8yPyrqeHuSH1xnKCU2S3tGu6opfn7tvrn5ryz3epRAR4` and the key of its box `En5Km6fp2jyumPh8Lp15rN`. As the secret of a window it would make the closed half `9uh4eGQhJWbkFs9ysnHKMSdi4kobBb2zxSr1fN5TM12S`, the open one `CUSFvE5rNUufPfZnW2vexTQ5JhCW7eeMZHobeb7vwJ2x`, and the shared secret `1fCkv1CNTHEkVK1rDnF6yZMpeLvQFt88gaH3LvnS8JG6`. As a spare key it is `5QSF-DR7K-DH4B-3D8H-B16M-NNY8-54E8` on paper, and makes the own key `3Cw83bbTiktzaU1fJoeiyQJAvihrUwvzr1FScjjyJWLJ`, then `1giAXSRM2PZ82jgwMPTTZp7fNKQ9kQE2hGSNRZ2T2CKe`, and the open half for signing `WTyEnfGBEtiaIKjfriAFJboTgM3H4x/AMjsp2Urf9Y4=`. From the first of these two come the salt `ELcTqefAYutXev8LaKzkuhnaUghzxTa5jgXPtxsptF6j` at that address, and the guard `04058ccbea66cbfff43b7da92451250b7e61ec891070866e4514e5253a6f07db`. If the first key of all belonged to a browser, its secret at that address would be `F13jCJWgd1JLrN414FNgNk`. And whoever connects one with the link above meets it at `emd3GsRRWmy35cmCeuYqrH`, with the shared secret `3775SkYknEPwtYV5FvueNTQZDXnB5wVQM3vrpCVMpQnL`. From the key `5QSgdDAhURi5RqonpkLMJG` of a list come the key `UmzRjoLswL9fkMmKSPzcWk` for the cards of `WmTqL8dZcY3vNfJr5XeKpB`, and `7R8BC65GWjBgjmvJnM159m` for those of people. When somebody asks with the first key, the ticket for the question `WmTqL8dZcY3vNfJr5XeKpB` at that address is `3x1NaBpbxshfTmhWPfxD2BBYnpfhHv4dTqM5hQbif4Zp`.

## What the hub is asked

Whoever comes shows their proof as `Authorization: Bearer <proof>`. Whoever isn't let in hears the same as where nothing stands: 404. So nobody learns from the hub whether a link has ended, was never one, or the map is gone. Two hear more, 410: whoever comes with the last invitation that somebody on the list has said yes to, and the last owner of a map that was taken back, when they ask for its list. Then another computer of theirs knows that nothing was lost. And when we have taken a map away, because somebody has reported it, everybody hears that, 410 as well. Whoever wants to put a whole list there that isn't theirs hears 403, whether a map stands there or not. Some hubs also want a pass, as `Hub-Pass`, from whoever sends a new map. Whoever was let in at a map needs none there.

What one answer says is from one moment, also when somebody is changing the map right then. So the boxes in it are always made for the key that it names.

When a map asks for [the login of a company](#the-login-of-a-company), whoever comes with a link or in a window also shows what their browser has made for this map, 44 letters as `Hub-Browser`. Whoever hasn't signed in hears 401. `Hub-Sign-In` has the server where they can, and the answer says it too, as `"signIn"`. Whoever gets in also reads that header, with the map and with `HEAD`. So when they give somebody a link, they can say that it asks for this login.

**A map** stands at `/api/maps/<address>`.

| Request | What it does |
|---|---|
| `GET` | gives the locked map, as `application/octet-stream`. The `ETag` is its SHA-256, in hexadecimal digits. `Hub-Number` says which version it is, `Hub-Lock` with which key it is locked, and `Hub-May` what whoever comes may do here. `Hub-Way` is their way in, and `Hub-Box` their box, in base64. Whoever may change who gets in also reads in `Hub-Changes` how often the map or its list has changed, and in `Hub-Due` a `1` when a new key is due. When [another guard waits](#another-spare-key) at the place of whoever comes, or of the person to whom their window or browser belongs, `Hub-Waits` says the first day on which it counts, and behind a space the guard |
| `HEAD` | gives the same without the map. Whoever may ask reads in `Hub-Questions` how many questions are open. The owner and every person also read in `Hub-New` how much has come since they have looked last. Neither of these two counts as a visit |
| `PUT` | puts the next version there, locked with the key of now. It needs `If-Match` with the `ETag` of the version whose place it takes, and in `Hub-Number` its own number, which is higher |
| `DELETE` | takes the map back, with everything that belongs to it. Nothing can stand at this address after that |
| `POST /api/maps/<address>/opened` | says that somebody has the map on their screen, so it stays for two more years |

**Who gets in** stands at `/api/maps/<address>/ways`.

| Request | What it does |
|---|---|
| `GET` | for whoever looks after the list, gives all of it: `{ "version": "…", "number": 3, "lock": 1, "way": "…", "may": 511, "isDue": false, "ways": [ … ], "locks": [1] }`. `version` is the SHA-256 of the locked map, and `way` and `may` are of whoever comes. `locks` are the numbers of the keys with which something is locked that people have asked, or a name. The `ETag` is the number of changes. A map from before there were lists has an empty one, and `"0"`. Every other person gets their own line and those that they have made, without `isDue`, `locks` and `ETag`. Whoever comes with an invitation gets its line, and in `"gets"` what they would be able to do: `{ "lock": 1, "gets": 3, "ways": [ … ] }`. When the map asks for the login of a company, whoever looks after the list gets that as `login`. An invitation has the server of it as `"signIn"`. So has the answer for somebody who hasn't signed in yet, and the only lines in it are their own one, their windows and their browsers |
| `PUT` | puts the map and its whole list there, all of it or nothing: `{ "number": 3, "lock": 2, "locked": "…", "ways": [ … ] }`, the locked map in base64, and of each line everything that somebody writes. One of them is the owner's. It is how the first version comes, with `If-None-Match: *`, and how a map gets a new key, with `If-Match` and the `ETag` of the list. The `lock` has to be higher then. What a line is stays as it was, also who has made it and what somebody shows there. `"login"` says for which login the map asks from now on. When the map gets another owner, and the place of the one until now has a guard, it needs `"signed": { "open": "…", "salt": "…", "sign": "…" }`, and `open` and `sign` are in base64 |
| `PUT …/ways/<way>` | puts one more line there, a link, an invitation, a window or a browser, with `"lock"`, the number of the key in its box. The last day of a window or an invitation is in eight days at the latest, and the one of a browser in 31. Each person can have five browsers there. The ten newest windows of each person stay, and when the list is full the oldest windows go, so that something else has room |
| `DELETE …/ways/<way>` | ends one, at once, with the windows, the browsers and the invitations that belong to it. Then a new key is due, but not after a window. Whoever looks after the list can end everybody but the owner, and everybody else only themselves, and the links, invitations, windows and browsers that they have made. With `Hub-With-Questions: yes` everything goes that was asked and answered this way, for whoever may delete that |

This is what somebody writes into a line: `{ "way": "…", "kind": "link", "belongs": "…", "by": "…", "proof": "…", "may": 3, "until": null, "box": "…", "card": "…" }`. An invitation can also have `"place"`, and an invitation or a person `"name"`. `proof` is the SHA-256 of the proof. `by` is the line that has made this one, and `belongs` the one without which it is good for nothing: a window, a browser and an invitation belong to whoever has made them, and every other line to itself. The hub adds `lock`, `came` (with which change), `questions` (how many have come this way and are still there), `nameLock`, `takes` (`1` when this person takes the map), and `since`, what somebody has left there since the list was written, one after the other. `{ "yes": "…" }` is the answer of a yes, and `{ "key": "…" }` the one of another key for this place. When somebody has said yes who was on the list already, the `way`, the `by` and the `card` of that invitation stand beside their answer, because its line is gone. The owner and a person can also have a `"guard"`. It comes with the first list, with a yes, or with another key. With the first list and with a yes another one can come along that `"waits"`, and `"counts"` is the first day on which it counts. Here the hub takes any day, because it is somebody's own place. For one that comes later it says the day itself. The list doesn't show these two.

A list can have 200 lines. Somebody who doesn't look after it can let in twenty. A box can have 4,000 letters, a card or an answer 2,000, and a name 400.

**A yes** goes to `/api/maps/<address>/yes`, as a `POST` with the proof of the invitation: `{ "shows": "…", "box": "…", "answer": "…", "lock": 1 }`. `shows` is the proof with which somebody comes from now on. It gives `{ "way": "…", "may": 3 }`. With `"may"` in it, somebody takes only that much of what the invitation allows. Whoever the owner wants to give the map to sends one with their own proof, and with nothing in it. A yes can also have a `"guard"` for the place, and with it `"waits"` and `"counts"`. At a place where five things were left since the last list there is no room for a yes until the next one is written.

**Another key for one's own place** goes to `/api/maps/<address>/keys`, as a `POST` with the proof until now: `{ "proof": "…", "box": "…", "answer": "…", "lock": 1, "guard": "…", "signed": { … } }`. `signed` is needed when the place has a guard. A hub that takes nothing new takes this all the same. At most five of them fit at one place until the next list is written, however often somebody has said yes there.

**Another guard for one's own place** goes to `/api/maps/<address>/guard`, as a `POST` with one's own proof: `{ "guard": "…" }`. It waits for thirty days, and the hub gives the first day on which it counts: `{ "counts": 20848 }`. The same one sent again changes nothing, and another one begins anew. `null` takes it away, but not any more when it counts already. When another one comes then, the one that counts takes the place of the first. At a place without a guard it is the guard at once, and `counts` is `null`. The next key of the place takes away what waits there.

**Signing in** goes to `/api/maps/<address>/login`, at a map that asks for the login of a company.

| Request | What it does |
|---|---|
| `GET` | says where somebody signs in: `{ "signIn": "login.example.com", "issuer": "…", "authorize": "…", "token": "…", "client": "…", "scope": "openid", "type": "code", "mode": "fragment", "another": "select_account", "nonce": "…" }`. `authorize` and `token` are the two addresses at the login, for signing in and for changing a code. With the `mode` `fragment` that login can answer behind a #, and with `query` only behind a question mark. `another` is the `prompt` with which that login lets somebody sign in with another account: `select_account`, or `login` when it says that it doesn't know that one |
| `POST` | brings what the login has said: `{ "token": "…" }`. The hub says until when that counts: `{ "until": "2027-01-01T21:00:00.000Z" }`. With a `forAll` beside it, this counts only in that browser so far. Whoever comes with the key of the place brings it back, `{ "forAll": "…" }`, and then it counts at the whole place |

**What people ask** stands at `/api/questions/<address>`, for whoever may ask. When the map goes, all of this goes with it, and a new version of the map changes nothing about it.

| Request | What it does |
|---|---|
| `GET` | gives all of it, in the order in which it came: `{ "said": [{ "nth": 1, "at": "<question>", "lock": 1, "locked": "…" }, { "nth": 2, "at": "<question>/<answer>", "lock": 1, "locked": "…" }], "names": [{ "way": "…", "lock": 1, "name": "…" }], "owner": "…", "number": 3, "lock": 1, "way": "…", "box": "…" }`. `number` and `lock` are those of the map by now, and `way` and `box` are of whoever comes. So an open page notices a newer version, and a new key. When the owner or a person has said something, it also has their `way`, and `names` says who that is, for everybody but the owner. A piece without a `way` came with a link. Whoever looks after the list gets the `way` of each piece. The owner and every person get in `"seen": 1` up to which number they have seen it. The `ETag` stays the same as long as all of this does. Whoever sends it back in `If-None-Match` gets 304 when nothing is new, and nothing else |
| `PUT …/<question>` and `PUT …/<question>/<answer>` | puts one piece there, and gives its number: `{ "nth": 2 }`. `Hub-Lock` says with which key it is locked, and that has to be the one of now. Sent twice, it stands there once. Nothing takes the place of another piece. What comes from a person isn't new to them, when they had seen everything before it. With a question, `Hub-Takes-Back` can have the SHA-256 of the ticket for it, in hexadecimal digits. An answer has none |
| `DELETE …/<question>` | for whoever may delete what others have asked: deletes a question and its answers. With `If-Match: "2"` only as long as it has two answers |
| `DELETE …/<question>` with a ticket | takes a question back, as long as it has no answer. `Hub-Ticket` has the 44 letters |
| `POST …/seen/2` | says that the owner or a person has seen everything up to this number. A number is never given twice |

A map can have 100 open questions and 500 pieces, with 256 kB together. It takes no piece more while something there is still locked with thirty keys from before.

**Somebody's own list** stands at `/api/lists/<address>`. `GET` gives it to whoever knows its address. `PUT` and `DELETE` need the proof that fits the address. With `If-Match` a `PUT` only does something when nothing newer has come, and with `If-None-Match: *` only when nothing is there.

**What stood on that list before** stays for thirty days, when a `PUT` has once said `Hub-Older: keep`. That holds from then on, whatever comes later, and what stood there when the list is deleted stays as well. The next list at this address has to say it again. Nobody can take it away earlier. The app says it with the list of all maps, and not with the one of a browser. On each day there is room for 256 kB of it, and what comes first gets it. A hub that is nearly full keeps nothing more of what is replaced. Both requests need the proof of the list.

**When a list belongs to [locking out a lost computer](#the-spare-key),** its `PUT` says `Hub-For: lock-out`. The hub takes it then, as it takes another key for a place, also on a day on which it takes nothing else any more.

| Request | What it does |
|---|---|
| `GET …/older` | gives the days on which something else has taken the place of what stood there, counted from 1 January 1970: `{ "days": [20818, 20820] }` |
| `GET …/older/<day>` | gives what stood there until then, one after the other, in base64: `{ "older": ["…", "…"] }` |

What is sent twice does the same as once, so a line that breaks can be tried again. After a `PUT` of a map or of a list, `{ "room": 97 }` says how many percent of the hub are still free. A map stays for two years after somebody has opened it last, or sent it anew. A list stays for five years after it was used last.

A no comes with `{ "cannot": "…" }`, a sentence for whoever has asked:

| Number | When |
|---|---|
| 400 | something is missing, such as the number of a version, or it is no list that a hub could keep, or no login that a map could ask for |
| 401 | there is no proof, or not the pass that this hub wants. Or the map asks for the login of a company, and whoever comes has to sign in there first |
| 403 | with this proof somebody gets in, but may not do this. It is the same with an invitation before a yes, and when whoever has made it can't let anybody in any more. Or the proof doesn't fit the address, or the ticket doesn't fit the question. Or only the spare key can do this, and the day of another one hasn't come yet. Or this isn't what the login of the company has said for this sign-in, or the place belongs to somebody else there |
| 404 | nothing stands there, nobody gets in this way, the question is gone, or the map asks for no login |
| 409 | a hundred questions are open at this map, or there is no more room for what people say there, for one more way in, or for one more yes or new key at this place. Also when something else has this name, or when somebody says yes who is on the list already, at another place. Or the owner of a map wants to sign in there, and doesn't have to |
| 410 | we have taken it away, because somebody has reported it. Or the map was taken back, and its last owner asks who gets in there, or wants to put something there again. Or somebody on the list has said yes to this invitation |
| 412 | something newer stands there, or the map has another key by now, or asks for another login. Or the question has other answers by now, or one at all, when somebody wants to take it back |
| 413 | it is too large |
| 429 | it was too much in a short time, or on this day. When it says `Retry-After`, everybody from this address can come again after so many seconds |
| 502 | the login of the company doesn't say right now how somebody signs in there, or with which keys it signs |
| 503 | the hub takes nothing now. Or a map is changing again and again right now, and whoever has asked for its list or its questions looks once more in a moment |
| 507 | the hub is full |

## What somebody could see

- **Whoever has the whole link** can open the map. That is what a link is for. It also means that whatever carries the link could: a mail, a chat, an AI that has got the link for you, or the list that some computers keep of what you have copied. Some of them open links by themselves, to look for bad ones. The link also stays in the list of pages that a browser has opened.
- **Whoever had a link that has ended** has seen what was there until then, and perhaps kept a copy. From the hub they get nothing any more. The map and everything that comes after it has another key, and that one never was in their box.
- **Whoever finds an invitation before you do** can say yes to it, and stands on the list under your name. You notice it, because it works once: you read that somebody has used it, or that nothing stands there, when that one is off the list already. Then whoever has sent it takes that one off and invites you again. When the answer is yours, nobody else can use that invitation, also when they find it in an old mail.
- **Whoever was on the list and has gone** knows what stood there until then: the map, the questions, and the links that they have made. Whoever has looked after the list knows every link. These links go on, so that nobody else is locked out, and whoever takes somebody off the list reads which ones they are. A new version opens for none of those who have gone, also not when they get hold of what the hub keeps.
- **Whoever looks after the list of a map** can read everything there, let in others, and end everybody but the owner. So give that only to somebody whom you would give the map to.
- **Whoever can read the file with your own key** can open all of your maps, change them, and take them back. They also get in wherever others have let you in, under your name. Nobody can find that key by trying. They can do that until you lock the computer out with [your spare key](#the-spare-key), and they can't lock you out first. They can also write on the list of your maps what they want, and read what stood there in the last thirty days, with the names of maps that you have taken back since. At your maps they can let in others, and break what stands there. So lock the computer out within thirty days, and read what the window says afterwards. After that your spare key can miss a map that they have taken off your list, when no other computer of yours knows it. As long as you haven't written it down, the spare key stands in that file as well. The file is plain text, so every program that you start can read it, as it can read your other files. On a Mac and on Linux no other person on that computer can. On Windows it has the same rights as all files in your home folder. The links to ask that others have sent you stand beside it, with the key for your tickets, and it is the same with them.
- **Somebody else who has an account on your computer** can't read that file. When the app opens a map in your browser, or a window for you alone, the browser is started with an address of this computer that is good for one visit. On Linux others can see it, and the app turns them away there. On a Mac it stands where nobody else sees it. Only when a company has switched off `osascript` on that Mac, it doesn't, and whoever is faster than your browser could get in there.
- **Whoever finds your spare key** can do everything that you can, and lock you out. So keep it where nobody else looks.
- **Whoever has a link to ask** can also see everything that was asked and answered at this map, with whichever link, and write under any name. But the page shows it when a name comes from the list, and one that somebody has typed looks different. They can take back a question that they have asked themselves, as long as nobody has answered. Anything else they can't change or delete. When one of them wants to fill the place with nonsense, they can, until you end that link. You can let everything go with it that was asked with it.
- **Whoever uses the same browser later** finds the link in its list of pages. With a link to ask, the page also keeps in that browser the name that somebody has typed, what they have asked at this map, how they like to see it, and how far they have read, so it can say what is new and what has changed. For that it keeps a number for each sentence of the map, and no word of it. The key for their tickets stays there, too, so whoever uses that browser later can take back what was asked in it. When somebody opens a map of their own from their list, that window can delete what was asked until it is closed, and for one week at the most. With a link to read, the page keeps nothing of this but how they like to see the map, and that only until the window is closed. When a map asks for the login of a company, the browser also remembers that somebody has signed in there, with every link. So for twelve hours the map opens in it for whoever finds the link.
- **Whoever has a phone of yours in their hands** can open all of your maps there, and ask and answer under your name, as long as that browser is connected and the phone lets them in. They can't change a map, let in anybody, or take that key along. You disconnect it at a computer, and then each of your maps gets a new key. When you have only a browser, your spare key locks it out. As long as you haven't written that down, it lies in this browser, and whoever has the phone could read it there.
- **Whoever sees the code** with which you connect your phone can use it first. They get nothing by that, as long as you type only the number that your own phone shows.
- **Whoever has only the front of a link** learns nothing from the hub, not even whether a map stands there. Two cases are different. When we have taken a map away, because somebody has reported it, everybody hears that. And a map from before there were lists is given to them, locked.
- **The hub** sees how large a locked map is, and when it was sent and opened. It sees how many ways in there are, what each of them may do and until when, and which of them somebody has come by. It sees which of them are people, or browsers of somebody, who has let in whom, and what each of them has said and when, but not what it was. Of the list of your maps it sees on which of the last thirty days that has changed. It doesn't see their names. What somebody shows at one map is good for that one alone, so nothing that they show says that the same person is on two lists. Like every website, it sees from which address on the internet somebody comes. It doesn't get a key, and nobody tells it what the map is called, or whose it is. But when you send a map, take one back, or look at what you have sent, your computer asks for your list and for your maps right after each other. So whoever watches the hub in that moment could work out which maps belong together. The page on a connected phone does the same whenever it looks. It could give out an older version of a map, or none. Your own computer notices that when you look at your maps, and somebody with a link can only tell by the number and the day. A changed map can only come from somebody who has its key. Of what people ask, it sees how many questions there are, how long each piece is, when and by which link it came, and which answers belong to which question. No ticket says that two questions are from the same person, but the address on the internet from which they come can. It could leave a piece out, or show them in another order. It can't change one, or put an answer under another question. Who has said something it could say wrongly: that a piece is Marta's and not Ben's, or that it came with a link. For who is on the list and for what stands in a piece nobody needs its word, and for this they do.
- **When a map asks for the login of a company,** the hub knows which login that is, and so mostly which company. In the moment in which it checks an ID token it sees everything that stands in it: the number that somebody has there, and with some logins more, such as a mail address. The hub keeps nothing of that. It writes down a SHA-256 of that number, of the login, of the address of the map, and of a secret of its own. So it notices at one map whether the same person signs in again. Whoever reads its tables doesn't learn who that is, nor that the same person is at two maps.
- **The login of a company** hears that somebody wants to use the page of this hub, and when, as with every other page that people sign in to there. It doesn't hear which map they want to open, and it never gets what opens one.
- **Whoever has left the company** has seen what was there until then. The login alone gives the map no new key. So take them off the list all the same, when you hear of it. Then nothing new opens for them, also not when they get hold of what the hub keeps.
- **A hub that is on somebody's side** could let them in with a link that has ended. Then they read what they could read before. They could also read what was asked until then, and nothing that came after it. When you have locked out a lost computer, such a hub could hide that from the others who have let you in at their maps. Then whoever has the computer also reads what is sent there later, until such a map gets a new key for another reason. Your own maps have got theirs in the moment in which you have locked it out. Together with somebody who has once looked after the list it could do more. That one has seen the cards of the others, and with what stands there they can write a whole new list, which looks as if somebody had made it who still looks after it. Then they can also read what is sent after that. Such a hub could also let in somebody who has a link or a place on the list, and hasn't signed in at the company: the login is a door at the hub, and no second key.
- **The company whose computers a hub runs on** may keep its own notes. For our hub that is Cloudflare. It keeps a part of all requests for at least a month: when something was asked for, at which address, and from where.
- **A program that writes the # of a link as `%23`** makes the browser send the secret along, as a part of the address. The hub's page puts the # back at once, and the map opens. But then the secret has been where it should never be: in the hub's hands for that moment, and perhaps in those notes.
- **Whoever can change the hub's page** could make it read the secret, because the page opens the map in the browser of whoever has the link. In a connected browser, and in one in which you have said yes, it could open all of your maps in that way. That is why such a browser never may do more than ask. The page could also read a spare key that somebody types there, or that still lies there. So the one of a computer belongs into no page, and whoever has only a browser risks nothing more with theirs than reading and asking. If you don't want to believe that page, `npx system-map-wiki open` opens a link on your computer without it.

Nobody who looks for holes in such things for a living has looked at this one yet.

## When somebody has seen what they shouldn't

- **A link:** end that one, with `npx system-map-wiki links 6Tn4GkB --end "For the accountant"`. It opens nothing from then on, and all others stay as they are. What somebody has already read, nobody can take back.
- **The usual link,** which has no name: `--end "to read"` or `--end "to ask"`. The next time you ask for it you get another one.
- **Your own key, or a computer that is lost:** type `npx system-map-wiki me` on another one, and your spare key in the window that opens. Then all of your places get another key, and the old one opens nothing any more. All of your links go on. Nobody can take back what somebody has done with it until then, so the window says what has come there in your name, and who gets in. Take off whoever you don't know.
- **A phone that is lost,** or any other browser that you have connected: type `npx system-map-wiki me` on a computer, and disconnect it there. Then each of your maps gets a new key. When you have only a browser, open `https://my.systemmapwiki.me/` in another one, type your spare key, and say that you have lost a phone.
- **When you have no spare key either,** ask whoever looks after the list of a map to give your place a new key: `npx system-map-wiki people 6Tn4GkB --again "Marta"`. Nobody can make you the owner of your own maps again. Whoever else may change them, or looks after their list, still can, and can let you in there as somebody new.
- **An invitation that somebody else has used:** take them off the list, and invite whoever you meant once more.

## When any of this changes

What is locked in another way gets another number in its first byte, and what was locked before stays readable. In [`tests/sent`](../tests/sent) stand maps as they were sent on earlier days, and what people asked at one, and every version has to open them. The texts for the keys never change: another key would mean another link.

## A hub of your own

Every program that answers these requests is one. Type its address once, with the first map from a computer, and it stands beside your key from then on: `npx system-map-wiki link --hub https://maps.our-team.example`. When it wants a pass, write it into that file as `"pass"`. A pass can be long, because nobody has to remember it.

Never give up the name under which it stood. Whoever has that name next could read the key of everybody who opens an old link.

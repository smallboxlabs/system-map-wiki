# The add-on for Claude Code

**Claude makes a small map that explains one thing to somebody who can't ask you, and gives you a link to it.** You say what it is about:

> Make a map of what happens when a payment arrives and nobody confirms it. It's for Marta, who starts on Monday.

Claude reads your project, asks you what it can't find out, and draws the map. Then it tries it on a second Claude that has nothing but the map. What that one gets wrong, or has to guess, is still missing, so Claude mends it and tries again. You look at it in your browser. After your yes, you get a link. Marta opens it on her phone, and needs no account for that.

## Get it

Type this in Claude Code:

```
/plugin install system-map --marketplace smallboxlabs/system-map-wiki
```

It needs Claude Code 2.1.275 or newer, and [Node](https://nodejs.org) 24 or newer.

## What it brings

- `/system-map:make` makes a map, or changes one. You can also just ask for a map.
- `/system-map:link` gets a link to it. It also says which maps you have sent, and takes them back.
- A reader that knows nothing. `/system-map:make` calls it.

There is no other program in it. It runs [System Map Wiki](https://github.com/smallboxlabs/system-map-wiki), the app that this folder belongs to, and gets it from npm.

## What leaves your computer

Your Claude reads and thinks as in all your work with it. Besides that, nothing goes anywhere before you say yes to a link. Then the map goes to systemmapwiki.me, and your code doesn't. The map is locked on your computer first, and the key stands only in your link. So whoever has the link can read the map, and we can't. [What stands behind a link](https://github.com/smallboxlabs/system-map-wiki/blob/main/docs/links.md) says exactly how, and what somebody could see.

A map can be clear and still be wrong. So let somebody who knows your system look at it before you send it.

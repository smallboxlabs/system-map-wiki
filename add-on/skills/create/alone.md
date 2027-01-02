# Make it alone

Somebody wants to understand one thing, and nobody is there whom they could ask. The map is all they get. You make it alone, and show it when somebody has read it. [How to make a map that explains something](making-a-map.md) says what all of this is about. Here stands how it goes in Claude Code, one heading of that page after the other.

1. **What is it for?** When you have heard for whom it is and what they should be able to work out, say in one sentence how you understand it, and go on. When you haven't, ask that, and nothing else yet.
2. **Follow the story.** Then ask once, and only about what you can't find out and what would change the map. When nobody can answer, go on, and say what you took. Say also that the rest takes a while without them, and that Shift+Tab, until it says "accept edits", keeps Claude Code from asking about every file.
3. **Draw it.** Give the map a folder of its own, such as `maps/late-payments`, or a place where this project keeps its documents. In it stands the folder `system-map`. A map that the project has already stays as it is. Write all files at once. Then, in the map's folder:
   - `npx system-map-wiki check` says what is wrong with it.
   - `npx system-map-wiki` opens it, and says at which address. Only a browser on the computer where you type this gets there. Let it run in the background.
   - `npx system-map-wiki questions to-ask.json` puts your questions there, each at its place. Write them into that file first, in the map's folder, as [the format](format.md#in-a-terminal) says it, and sign as Claude.
4. **Let somebody read it who knows nothing.** That is the agent `system-map:reader`. Give it the full path of the map's folder and the three questions, and nothing else: not what the project does, not what you expect, and not that one of them has no answer. After you have mended the map, start a new one.
5. **Is it true?** Go through every arrow once more with the places in front of you that you have it from.
6. **Show it.** Say where it stands open. When your commands run on another computer than theirs, they can't open that. Then `npx system-map-wiki save <file>` puts the map into one file, and they open that one at https://systemmapwiki.me/open. And say in a few sentences:
   - what the reader made of it: the three questions, and what it has answered. So they see at once when something isn't as they mean it.
   - what nobody has decided
   - that it can be clear and still be wrong. So somebody who knows this system should look at it before anybody else gets it.
   - that `/system-map:link` gets a link to it, for whoever it is for

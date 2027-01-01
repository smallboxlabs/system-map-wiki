---
inside: system
responsible for: what people have agreed on, and why
note: a folder in git, like your code
---
# The map's files

Its picture explains who writes these files, and who reads them.

One small text file for every box, for every arrow, and for everything that happens. They stand in a folder called `system-map`, beside the code or in a repository of its own.

## Rules

- It can be read without the wiki. Every file is ordinary Markdown.
- Another program, or another AI, can write one and read one too. What stands in the files is said in words in `docs/format.md`, and for programs in `docs/schema`.
  - Why: a map outlives the program that somebody has made it with.
- Claude writes it. A developer can change it in an editor too.
- It says what holds now. What held before stands in its history in git.
- A reason stands right under the rule or the promise that it belongs to. So does an idea that was turned down, and why.
  - Why: whoever comes later doesn't try it again.
- A box can have a map of its own, which somebody else keeps. Here stands only the address of that one, and which version of it somebody has read to draw the box.
  - Why not what is in it, too: then two maps would say the same, and after a month one of them would be wrong.
  - Why only the address: a link has in it what opens the map, and everybody who gets the project gets these files, too.
- It can say which boxes belong together, wherever they stand: that is a group, and it has a name. It can say how one thing changes another: plus or minus, and that it takes time.
- How somebody sees a map never stands in it: no colour, no junction, and nothing else that only belongs to a picture.
  - Why: two people can look at the same map in two ways, and it still says the same. Another program can draw it in a third one.
- What everybody shares is the version on the main branch. Only that one goes to a team's wiki, and never a draft.
  - Why: when two developers send two drafts, the last one wins, and nobody notices.

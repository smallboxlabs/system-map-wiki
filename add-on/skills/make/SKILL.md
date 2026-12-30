---
name: make
description: Makes a small map that explains one thing to somebody who can't ask, and tries it on a reader who has nothing but the map. Use it when somebody wants a map of how something works, or of what happens when it doesn't, such as "make a map of what happens when a payment arrives and nobody confirms it" or "I have to explain to a new colleague how logging in works". Also when they want to change a map like that. The map of a whole system, which a team keeps beside its code, is something else, and /update-map does that.
argument-hint: "[what it should explain, and to whom]"
allowed-tools: Bash(npx -y system-map-wiki@0.2.0 check), Bash(npx -y system-map-wiki@0.2.0)
---

# A small map for one question

Somebody wants to understand one thing, and nobody is there whom they could ask. The map is all they get. So everything that they need for this one thing is on it, and nothing else.

What was typed behind the command: "$ARGUMENTS"

## 1. What is it for?

**Who is this map for, and what should they be able to work out after exploring it?** When you have heard both, say in one sentence how you understand it, and go on. When you haven't, ask that, and nothing else yet.

Then write the question down as they would ask it: "My money is gone, and the shop says that I haven't paid. How can that be?" It decides about everything below. And take them for somebody who has never heard of this project, when nobody has said what they know.

## 2. Follow the story

Read first what people have written down: the README, what was decided, and a map in `system-map` when there is one. Then go through the code, from the moment when somebody starts it to the end that somebody can see. Look longest where it goes wrong. What if the other side is late, or says no, or never answers? Who notices? And when two parts say different things about the same, which one has the last word?

Keep in mind where you have everything from. You need it again in step 5.

The code shows what happens, and not what people mean. So the map says how it works today. Where two places don't agree, or nobody has decided what should happen, don't choose, and don't make up a reason. That is a question.

Then ask once, and only about what you can't find out and what would change the map. When nobody can answer, go on, and say what you took.

## 3. Draw it

Give the map a folder of its own, such as `maps/late-payments`, or a place where this project keeps its documents. In it stands the folder `system-map`. A map that the project has already stays as it is. [The format](format.md) says how the files are written. Write all of them at once.

- **The first page is what they see first.** It says in everyday words what this system is there for. Then it names the question. Then it tells the story in numbered steps, each one with a link to its arrow, so the numbers stand in the picture too. At the end it says what the map leaves out, and from when it is: "How it works today, as the code has it on 30 December 2026." Write all of that without a heading: at the start they see only what stands in front of the first one.
- **A box is there because the story can't be understood without it.** People belong to it, and so does what isn't yours, such as the bank. Cover each box with your hand. When the question can still be answered, the box can go. Most of the time one picture is enough.
- **An arrow says what the one side can count on from the other,** and what happens when that fails. With that, somebody can work out what you haven't written down. So most of what you know belongs there, and not into the boxes.
- **For the rest, one question decides:** would somebody who has read the map be wrong about this one thing without it? When not, leave it out. How a part does its work is hardly ever needed.
- **When something else can happen on the way,** and the question needs it, tell it as a page in `events/`.
- **A word that people use only here** gets its meaning in `words.md`. Better still, take an ordinary one. A name from the code stands there only when they will see it themselves, in a list or a log that they look at. Then the map says what it means, and where they find it.
- **It is for somebody outside.** So no names of colleagues or customers, no addresses from your network, and `code` and `talk to` only when they will work on it. A weak spot that somebody could use doesn't go on a map at all. Tell the person you work with.

Then, in the map's folder:

- `npx -y system-map-wiki@0.2.0 check` says what is wrong: which file, which line, and what to write instead. It also says what stands on something else in a picture, because you don't see it.
- `npx -y system-map-wiki@0.2.0` opens it, and says at which address. Let it run in the background.
- Put the questions there, each at the arrow or the box that it is about: the case first, and then what happens today. [The format](format.md#questions) says how. Sign as Claude. When one of them matters for the answer, the first page says so too.

## 4. Let somebody read it who knows nothing

You know too much to see what is missing. So write down three questions, and for each one the answer that you expect:

1. the one that the map is for
2. one where something is a little different: "And when the confirmation comes the next morning?" The answer doesn't stand there, but it follows from what stands there.
3. one that the map can't answer, because nobody has decided it, or because it is left out. Then the right answer is just that.

Start the agent `system-map:reader`. Give it the full path of the map's folder and the three questions, and nothing else: not what the project does, not what you expect, and not that one of them has no answer.

Then compare. What it had to guess is missing. What it has read wrongly can be read wrongly. What took it long to find stands in the wrong place, and what it never needed can go. Mend the map, and not the question. Then start a new reader, because this one knows the map by now. When the third one still can't answer, stop, and say what isn't clear.

## 5. Is it true?

A reader can tell whether a map is clear, and not whether it is right. So look again at the place that you have each sentence of an arrow from. What you don't find there goes, or becomes a question.

## 6. Show it

Say where it stands open, and in a few sentences:

- what the reader made of it: the three questions, and what it has answered. So they see at once when something isn't as they mean it.
- what nobody has decided
- that it can be clear and still be wrong. So somebody who knows this system should look at it before anybody else gets it.
- that `/system-map:link` gets a link to it, for whoever it is for

## When the map is there already

Read all of it first. The question stands on its first page. Change what is different, look for sentences that aren't true any more because of it, and let a new reader try it. Then `/system-map:link` sends the new version to the same link.

When somebody wants the map of a whole system, which their team keeps, `npx -y system-map-wiki@0.2.0 init` brings `/update-map` into the project.

# How to make a map that explains something

This page is for everybody who makes one: a person, Claude, or any other AI. It is about a small map that explains one thing. The map of a whole system, which a team keeps beside its code, has a page of its own for that: [the instructions](https://github.com/smallboxlabs/system-map-wiki/blob/main/system-map/instructions.md) in its folder.

Whoever gets the map may have nobody to ask. So everything that they need for this one thing is on it, and nothing else. [The format](format.md) says how the files are written. Without the app you can write them all the same, and whoever has the app can open them.

There are two ways to make one. Somebody wants to have something explained, or to explain it to somebody else: then you find it out alone, and show them the map. Or somebody wants to understand something themselves and think about it with you: then you [draw it together](#together). What makes the map a good one is the same.

## What is it for?

**Who is this map for, and what should they be able to work out after exploring it?** Say it in one sentence before you draw. Then write the question down as they would ask it: "My money is gone, and the shop says that I haven't paid. How can that be?" It decides about everything below. When nobody has said what they know already, take them for somebody who has never heard of any of this.

## Follow the story

Read first what people have written down, and a map of the same thing when there is one. Then follow the story from the moment when somebody starts it to the end that somebody can see, through the code or whatever else shows what really happens. Look longest where it goes wrong. What if the other side is late, or says no, or never answers? Who notices? And when two parts say different things about the same, which one has the last word?

Keep in mind where you have everything from. You need it again when you ask whether it is true.

**What you can't find out is a question, and never a guess.** The code shows what happens, and not what people mean. So where two places don't agree, or nobody has decided what should happen, don't choose, and don't make up a reason. When somebody is there, ask them, and only about what would change the map. What stays open goes on the map as [a question](format.md#questions), at the arrow or the box that it is about: the case first, and then what happens today. When it matters for the answer, the first page says so too.

## Draw it

- **The first page is what they see first.** It says in everyday words what this system is there for. Then it names the question. Then it tells the story in numbered steps, each one with a link to its arrow, so the numbers stand in the picture too. At the end it says what the map leaves out, and from when it is: "How it works today, as the code has it on 30 December 2026." Write all of that without a heading, because at the start they see only what stands in front of the first one.
- **A box is there because the story can't be understood without it.** People belong to it, and so does what isn't yours, such as the bank. Cover each box with your hand. When the question can still be answered, the box can go. Most of the time one picture is enough.
- **An arrow says what the one side can count on from the other,** and what happens when that fails. With that, somebody can work out what you haven't written down. So most of what you know belongs there, and not into the boxes.
- **What is only planned, or only believed, must not look like what is so.** Draw its arrows in grey, with `aside: yes`, and let the note say it: "from August", or "the manager thinks so". Promise nothing there, and put the question at its place.
- **For the rest, one question decides:** would somebody who has read the map be wrong about this one thing without it? When not, leave it out. How a part does its work is hardly ever needed.
- **When something else can happen on the way,** and the question needs it, tell it as a page in `events/`.
- **A word that people use only here** gets its meaning in `words.md`. Better still, take an ordinary one. A name from the code stands there only when they will see it themselves, in a list or a log that they look at. Then the map says what it means, and where they find it.
- **When it is for somebody outside,** no names of colleagues or customers stand on it, no addresses from your network, and `code` and `talk to` only when they will work on it. A weak spot that somebody could use doesn't go on a map at all. Tell the person you work with.

`npx system-map-wiki check`, typed in the map's folder, says what is wrong: which file, which line, and what to write instead. It also says what stands on something else in a picture, because you don't see it. `npx system-map-wiki` opens the map in a browser, and an open page follows every change by itself.

## When the question is what changes what

"The queue is too long, so we hire two more people. What else changes then?" Here nobody asks anybody for anything. So the boxes are something that can go up and down, and an arrow says that one of them [changes another](format.md#how-one-thing-changes-another).

- **Name a box so that "more" and "less" make sense with it:** "Waiting", and not "The trouble with the queue". `what it is` says what somebody would count or measure: "how long somebody stands there".
- **Ask two things at every box: what makes it go up or down, and what changes when it does?** A box without an arrow to it, or without one from it, is where to ask next. People tell you what troubles them, and seldom by themselves what that does to the next thing.
- **Say every arrow aloud:** "When there is more of this, and everything else stays as it is, is there more of that, too?" Then it is a plus. When there is less of it, it is a minus. When you would have to say "it depends", a box is missing between the two, or nobody knows it. Then it gets no sign, and a question.
- **Write under every arrow why it is so.** A sign alone is only a claim, and nobody can tell you where it is wrong.
- **Ask at every arrow how long it takes** until it shows. Often people do too much of something, because nobody can see yet that it works.
- **Follow the arrows until one of them leads back to where you began.** With no minus on that way, or with an even number of them, more leads to even more, and less to even less. With an odd number it holds itself back. People seldom see such a circle from where they stand, so tell it on the first page, step by step. `check` finds them all by the signs. When it names one that nobody would believe, or misses one that everybody knows, a sign or an arrow is wrong.
- **Boxes that belong together can have [a group](format.md#groups),** when that helps whoever reads: "What guests notice", or "What it costs". Then everybody can give them a colour.

## Together

Somebody wants to understand something, or to think a plan through, and the map is what you both look at while you talk. They know things that stand nowhere, and you can look things up and keep all of it in mind. So neither of you could make this map alone.

- **Begin with what they have said,** and with nothing more: three or four boxes, and the arrows between them. Open it at once, so they have it beside the talk. It may be wrong. A wrong picture that somebody can correct brings more to light than an empty page and ten questions.
- **One thing at a time.** They say something, you change the map, and you tell them in a sentence what is different now. Then ask one question: the one whose answer would change the picture most.
- **Take their words** for the boxes and the arrows. When one word means two things to them, say so. Often that is where a box has to become two, or one arrow becomes two.
- **Ask with a case.** "An order comes in at five to six, and the last van leaves at six. What happens?" Nobody has to know what an interface is to answer that. It also shows where two answers don't agree.
- **Keep apart what they know, what they believe, and what you have found out yourself.** What they only believe goes on the map as a question, with what they believe in it. When you find something that doesn't fit what they have said, tell them, and choose nothing for them.
- **"I don't know" is an answer.** Put the question at its place on the map, and go on with something else. At the end those questions may be worth more than the boxes.
- **Look up what you can find out,** when there is code or something written, and tell them what you have found. Don't ask them for it.
- **Tell them the whole story now and then,** as the map has it by now, and let them stop you where it is wrong.
- **Take away what doesn't help.** A box that you both needed an hour ago may be in the way now. When a picture gets crowded, one box may need an inside, or the question may have become two.
- **They say when it is enough.** Then tell them in three sentences what they know now that they didn't before, and what is open. The next time, read the map and its questions first, and go on from there.

## Let somebody read it who knows nothing

Whoever has made a map knows too much to see what is missing. So write down three questions, and for each one the answer that you expect:

1. the one that the map is for
2. one where something is a little different: "And when the confirmation comes the next morning?" The answer doesn't stand there, but it follows from what stands there.
3. one that the map can't answer, because nobody has decided it, or because it is left out. Then the right answer is just that.

Give the map and the three questions to somebody who has never heard of it: a person, or an AI in a new conversation that sees nothing but the map's folder. Tell them nothing else, not what you expect, and not that one of the questions has no answer.

Then compare. What they had to guess is missing. What they have read wrongly can be read wrongly. What took them long to find stands in the wrong place, and what they never needed can go. Mend the map, and not the question. Then ask somebody new, because this one knows the map by now. When the third one still can't answer, stop, and say what isn't clear.

## Is it true?

A reader can tell whether a map is clear, and not whether it is right. So look again at the place that you have each sentence of an arrow from. What you don't find there goes, or becomes a question. Where somebody may ask one day how you know it, write that under the sentence, as [the format](format.md#every-page) says it: `Known from:`, and then the file and its version, or the person and the day.

Say to whoever gets the map from you that it can be clear and still be wrong. Somebody who knows this system should look at it before others rely on it.

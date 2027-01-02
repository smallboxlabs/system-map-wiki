# How this map is made and kept

This folder is a map of our system. People read it in a browser, and Claude, the AI that our developers work with, reads the same files. This page is for both of them, and we change it whenever we learn what helps us.

The map says what we mean the system to do. Where the code isn't there yet, the map says that too, right under the promise. So people can explore what another arrangement makes possible while the old one is still running. A picture of how things work today says that it is one.

## What belongs on it

Every picture is there to explain something. Before you draw it, write down **what somebody should understand after they have looked at it,** and for whom it is when it isn't for everybody. That stands on the page of its box: "Its picture explains what happens to a request between the intake and the storage, also when it can't be right. It is for whoever wonders why a result hasn't come yet."

This sentence is the measure. What doesn't help with it stays out, and whoever comes straight to the picture knows what they see. It can change, too. Sometimes you only notice while you draw that a picture explains something else, or two things at once.

Then one question decides about every box, every arrow and every sentence:

**If this changed tonight and nobody said a word, who would be surprised tomorrow?**

- **Somebody outside of that part,** such as whoever works on another one, a customer, or the people who help customers. It belongs on the arrow between the two. "When the shop says *confirmed*, the card has been charged."
- **Only people who work inside that part.** It belongs inside the box, if anywhere.
- **Nobody.** Leave it out. The code says it already.

So the map is about where parts meet, and hardly ever about how a part is built.

**What nobody has thought of surprises nobody, until it happens.** So ask at every arrow: what if the other side is late, or wrong, or not there? What was decided about that goes on the arrow. When nobody has decided it, it is a question. Then what happens today stands in the question, and not on the map.

**When two parts can say something different about the same thing,** such as whether a room is free, the map says which of them has the last word. When nobody has decided that, it is a question too.

## How much goes into one picture

- **There is no right number of boxes.** What the picture is for decides that. In a larger system one box stands for more: a single class in a tiny app, a whole subsystem in a large one. A map of the world has no more names on it than a map of a town.
- **A part gets a box of its own** when somebody outside relies on it for something that no other box promises, or has to see the difference to understand what happens. What nobody outside can tell apart is one box. A box with two jobs is two boxes.
- **What has to be understood together stays in one picture.** Nobody should have to remember half of a rule while they look for the other half.
- **No box says whose it is.** Everybody looks after the whole system, and a name on every box makes people look after that one only. Show a person when they take part in what happens, such as the editor who chooses the day.

## The whole system, further in, and further out

- **The map opens at the whole system that we are building:** its main parts, and as much around it as shows what comes in, what goes out, and why. Nobody has to open a box to tell what the system does. `opens` in `map.json` says which picture it is.
- **Further in:** a box gets an inside when somebody asks something that the picture can't answer, or has to understand how it works and that would crowd the picture. Most boxes never need one. Stop where the code says it just as well.
- **Further out:** when something can only be understood with what stands around our system, draw a wider picture, such as the whole company, with our system as one box.
- **Every picture makes sense on its own,** because somebody may see only this one. So repeat what helps them. The wider picture can say in a few words what a closer one shows in full, such as that the pipeline sets some requests aside. Without it, people would wonder why those never come out. One place has all of it. The others say it in short, and lead there.
- **Change perspective** when another arrangement helps answer a different question. Following an article is one question, and finding out why none has come is another. Begin with a story in `events/`, because it puts its own numbers on the same picture. The wiki can't show one box in two arrangements so far. When a story isn't enough, draw a second, short box for that part where it is needed, and let its page lead to the first one.
- **An arrow is written once,** and seen in every picture that it reaches. All of a promise stands on it, so nobody has to open a box to understand one. A condition that changes what somebody expects stands beside it in the picture, as its `note`: "only when it is paid".

## The first map

"Read these instructions, and make a system map of this project." Nobody has to say more than that.

1. Read first what people have written down: what the system is for, how it is divided, what was decided, and why. Then look through the code and its tests. A map is as good as what its maker knows, so say in a few sentences what you found, where the system begins and ends, what is missing, and how you would draw it.
2. Ask once, and only about what you can't find out yourself and what would change the map. Say what you would take. Which story goes through all of it: "A customer presses Place order"? Who will read the map, and where have they misunderstood each other? Which other projects belong to the system, or is it only a part of this one? Shall the map show the system as you mean it to be, as it works today, or both? We suggest to begin with the first. Who is responsible for the whole? When nobody is there to answer, choose how to draw it, and say what you chose. What the system is meant to do, and who is responsible for it, stays a question.
3. Draw the whole system first. Begin with what it is meant to make possible, and with the parts that this takes. Then follow the story through it, also where something goes wrong on the way. The arrows that it passes have to say the most, each promise with its reason where somebody has written one down. One story is enough to begin with.
4. Cover each box with your hand. If somebody can still tell what the system does and how the story goes, the box can go.
5. The code shows what happens, and not what people meant. Some of it is only there because of how the system was once built, such as a list that goes out once a night. Ask whether that still has to be so. And where somebody relies on something that nobody has decided, or two documents don't agree, put a question there: the case first, then what happens today. The one that would hurt most comes first. What can wait until somebody stumbles over it can wait.
6. Tell the story on the first page, in numbered steps. Then the numbers stand in the picture too, and nobody has to guess what comes first. Say there as well what the map is for, who reads it, what it leaves out on purpose, and whether it shows what we mean or how things work today. A map that shows only today says so in its name too, and at the top of this page.
7. Then test it, with a question that the picture is there to answer, and one where something goes wrong. What would somebody say who starts here tomorrow, and has nothing but the map? Can they tell which part has the last word, and what nobody has decided yet? Better still, ask such a person. Explain nothing, and let them show you where they have read it. Then compare it with what the team has decided, or a picture of today with what really happens. What they had to guess is missing. What took them long to find stands in the wrong place. What they didn't need can go.

When hardly anything is written down, begin with few promises and more questions. Every answer is a piece of what was missing.

## When something changes

1. Ask the question from above about the change. Most changes of the code change nothing here. What each picture is for stands on the page of its box, and holds until we decide something else.
2. Show the words first: what you would change, why, and who relies on it. Then wait for a yes. This holds also when somebody has just said "put that on the map", because they haven't seen the words yet.
3. Change only what was decided. The reason goes right under it. So does an idea that was turned down, when it shows what we gave up, or when somebody would otherwise have it again next year. And where somebody may ask one day how we know it, `Known from:` says so there: the file and its version, or the person and the day. Then look for sentences that aren't true any more because of it: in a word, on the first page, in a story, and in every other picture that says the same.
4. Where nobody has decided, or two people say different things, ask. Don't choose.
5. Say what could go, too: a box, an arrow, or a sentence that nobody would miss.
6. Test a picture again when it has changed, with a question that it is there to answer.

## How to say it

- Say little, and say it exactly. Everybody who reads the map understands the sentence, and nobody can read it in two ways. Take some words away. When two people could expect different things now, put them back.
  - Too little: "The shop sends the order to the warehouse." Is it paid by then?
  - Enough: "The warehouse only gets orders that are paid."
  - Too much: "An order gets a 3 in the shop's table when it is paid, and only those with a 3 go out." Nobody outside needs the 3.
- A real case says more than a definition. Put one at a promise that can be misunderstood: "Friday's article comes on Thursday, and readers see it on Friday."
- An arrow begins at whoever asks or does something. Read it aloud from there to the other box. It is what the one asks, "Can they have this room?", or what it does there, "Reads the files". A request points at whoever has to do it. "Save this" tells nobody what is saved.
- Say who does what. "This was decided" leaves out who decided, and "here" leaves out where.

## Some cases

- **The database is replaced by another one.** Nobody outside notices, so nothing changes on the map.
- **The payment takes a minute now, and no longer a second.** Everybody who waits for it is surprised. It goes on the arrow.
- **The picture is hard to read.** Try clearer words and better places first. Then look which boxes nobody outside can tell apart, and suggest one box around them.
- **The code does something else than the map says.** Correct neither of them. Ask which one was meant. Only a picture of how things work today follows the code.
- **The team wants to see how things work today, too,** or an idea that nobody has agreed on yet. Put them side by side in one map: a picture such as "Our systems", with an "Old system" and a "New system" in it. That picture is only an overview, and no system of its own. So its page says `overview: yes`, and no line goes around the two. What belongs to both, such as the customer, stands in each of them, so that each can be understood without the other. Say at each box which of the two it is, because a link can lead straight into it. When different people look after them, make two maps, the second one in a folder of its own such as `today/system-map`. A map has one list of words, and one person who is responsible for the whole.
- **The old system and the new one run side by side for a while.** Draw arrows between them only when somebody has to understand how that goes. They say what goes over, when, and which of the two has the last word until then.
- **Nobody remembers what a promise is for.** Ask who still relies on it. When nobody does, suggest taking it out.
- **Something is confidential, or could do harm as long as it is open,** such as a plan that isn't public yet, or a page that lets strangers in. Tell the person you work with, straight away. Don't write it on the map or into a question, because many people read both.

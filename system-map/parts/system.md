---
responsible for: one map of a system that people and Claude both read, and one place to ask about it
---
# How this wiki works

You are looking at a map of the app that you are using right now. A map of your own system looks the same. Follow the numbers in the picture.

1. You [look at the map](../arrows/what-can-i-count-on-here.md) in a browser. Your whole team sees the same one.
2. Something isn't clear. You click it, and [ask](../arrows/here-is-my-question.md). A question mark stands there now, and somebody answers.
3. A developer [tells Claude](../arrows/bring-the-map-up-to-date.md) to update the map. What belongs on it stands in [the instructions](../instructions.md), for people and Claude alike.
4. Claude [reads the questions and the answers](../arrows/what-has-been-asked.md), and says what it would change.
5. The developer says yes, and Claude [writes the answer into the map's files](../arrows/this-was-decided.md), with the reason.
6. The wiki [reads the files](../arrows/what-does-the-map-say-now.md), and shows the new map. In a team they travel like your code: the others see it when the change is on the main branch.
7. The map answers your question now. So Claude [deletes the question](../arrows/this-is-on-the-map-now.md).

The wiki that you open on your own computer is only yours. A team shares one: it runs on one computer, and everybody opens it from their own.

## Rules

- The map says what people mean, and not what the code happens to do. When the two don't agree, that is a question.
- An answer counts when it stands on the map. Until then it is something that somebody has said.
- A question is deleted when the map answers it, or when it doesn't matter any more.
  - Why: otherwise the same thing would stand in two places, and one day the two don't agree.

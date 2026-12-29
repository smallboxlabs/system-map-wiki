---
from: backend
to: pipeline
when: all the time, so the backend has an article as soon as it is ready
gets: the ready articles, everything since the last one it took
note: ready means good enough, not that readers can see it
---
# Which articles are ready?

## What the backend can count on

- A ready article has a title, a text and a date, and is good enough for its newspaper. The backend doesn't have to judge it again.
- An article comes as soon as it is ready, also before its day. "Ready" doesn't say that readers can see it.
  - Why: there has to be a newspaper on Friday morning, even when the pipeline is down. So Friday's article has to be with the backend before Friday comes.
  - Turned down: the pipeline keeps each article until its day. That works until the pipeline is down on Friday morning. Then the article is stuck inside it, and there is no newspaper.

## When it goes wrong

If the pipeline doesn't answer, readers still see what the backend already has. Only new articles and corrections wait.

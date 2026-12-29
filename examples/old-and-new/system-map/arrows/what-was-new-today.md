---
from: part-a
to: storage
when: every night, after midnight
gets: every result that was kept on the day before
aside: yes
---
# What was new yesterday?

## What Part A can count on

- A result belongs to the day on which it was kept, also when its request is older. So a day that is over never gets another one.
- The answer always looks the same, also when the storage keeps its results in another way.
  - Why: in the old system a small program [reads the database by itself](old-what-was-new.md), and can stop when something there is changed.

## What the storage can count on

- It asks only at night, when hardly any new results come in.

## When it goes wrong

If Part A misses a night or more, it asks in the next one for every day that it hasn't got yet.

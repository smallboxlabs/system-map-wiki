---
from: second-look
to: storage
when: a result has passed the second look
gets: it is kept
---
# Keep this result

## What the storage can count on

- Only results that have been looked at come here. So nobody has to check them again.

## What the second look can count on

- When the intake has handed a request over twice, only one result is kept.
  - Why: after a standstill, one that the pipeline was in the middle of goes through again. It still has [its number](../parts/intake.md), so the storage sees that it is the same one.

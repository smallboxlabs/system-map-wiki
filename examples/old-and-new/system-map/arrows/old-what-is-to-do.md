---
from: old-night-run
to: old-database
when: from six in the evening until eight
gets: every request that it hasn't worked on yet
---
# What is still to do?

## What the night run can count on

- While it works, nobody else writes anything there.
  - Why: it checks all requests first, and then works them out. What came in between would never have been checked. So we take no requests after six.

## What the database can count on

- When a result is ready, the night run puts it beside its request. When a request can't be right, it puts that there.

---
from: intake
to: check-1
when: a request has been written down
gets: it becomes a result, or it is set aside
---
# Get this request ready

## What the intake can count on

- No request gets lost. Its result is kept in the storage, or it is set aside, and then a person looks at it. The pipeline says which of the two has happened.

## When it goes wrong

Until the intake has heard that, it keeps the request. So after any standstill it hands over everything that isn't finished, the oldest first.

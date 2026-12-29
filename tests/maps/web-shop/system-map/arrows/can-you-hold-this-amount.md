---
from: order-service
to: payment-company
when: everything in an order is put aside
gets: yes with a number, or no
note: held is not taken
---
# Can you hold this amount?

## What the order service can count on

- A held amount can be taken for seven days. Then the bank lets go of it.

## When it goes wrong

No answer: we ask again with the same number, so nothing is held twice.

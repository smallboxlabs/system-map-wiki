---
from: shop-front
to: order-service
when: a customer has pressed Buy
gets: an order number, or what stands in the way
---
# Can we take this order?

## What the shop front can count on

- An order number means that everything is put aside, and the money is held or taken. There is nothing left to check.

## What the order service can count on

- Every basket has a number of its own, so somebody who presses Buy twice buys once.

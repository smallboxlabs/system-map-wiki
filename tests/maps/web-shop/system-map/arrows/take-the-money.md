---
from: order-service
to: payment-company
when: the parcel has left, or straight away when the order needs longer than seven days
gets: the money is on its way to our account
---
# Take the money

## What the order service can count on

- It can take less than was held, and the rest goes back by itself. It can do that once for every order.

---
from: hand-over
to: order-service
when: a parcel has its label
gets: the order counts as sent, and the customer hears about it
---
# The parcel is on its way

## What the order service can count on

- The parcel exists, and has a number that can be followed.

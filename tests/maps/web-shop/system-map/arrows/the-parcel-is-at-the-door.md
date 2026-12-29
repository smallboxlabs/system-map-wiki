---
from: courier
to: order-service
when: a parcel is delivered, or nobody was at home
gets: the order is finished, or customer service calls the customer
aside: yes
---
# The parcel is at the door

## What the order service can count on

- It can come late, and for some parcels it never comes. So no order waits for it.

---
inside: old-system
responsible for: almost everything
---
# One large program

Its picture explains why it is so hard to change: everything uses the same database. It is for whoever wonders why we are building a new system.

1. The intake [writes a request into the database](../arrows/old-keep-this.md).
2. At night the night run asks it [what is still to do](../arrows/old-what-is-to-do.md).
3. At eight in the morning the delivery asks it [what is done](../arrows/old-what-is-done.md).

## Why we are building a new one

Five arrows lead to [the database](old-database.md). Whoever changes something in it has to look at all five, and two of them come from outside. And it runs as one program: when one part of it stands still, all of it does.

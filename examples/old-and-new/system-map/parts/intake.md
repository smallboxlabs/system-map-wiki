---
inside: new-system
responsible for: taking in every request, and losing none
---
# Intake

## Why it isn't part of the pipeline

A request has to be safe before anybody works on it. So the pipeline can stand still for an hour, and nobody has to ask us a second time.

## Rules

- Nobody can send a request without saying how we can reach them.
  - Why: if something is wrong with it, somebody has to call them.
- It writes a request down first, and only then says that we have it.
- It gives each request a number, and that number never changes.
  - Why: a request can go through twice. Then everybody can see that it is the same one.
- It takes requests at night, too. [The old one](old-intake.md) can't, because the night run needs the database for itself.

---
from: commands
to: server
when: somebody types system-map-wiki, or shares it with a team
gets: the address of the page
aside: yes
---
# Open the wiki

## What the commands can count on

- They get the address when the page can be opened, and not before.
- On your own computer each map has an address of its own. It gets the first one that no other map has, and keeps it, so it is the same one every time, whatever else is open. Only when another program stands there, the wiki opens beside it for that time.
  - Why: a browser keeps apart what two addresses have stored in it. At another address it wouldn't know any more what you have seen on that map.
- A shared wiki has a fixed address. When something else stands there, it doesn't open, and says so.
- A map that somebody else has sent opens here like any other, and nobody can change it. So does one that you are about to send, as others will see it.
- When somebody looks inside a box that has a map of its own, the server asks them what opens that one. It doesn't know it itself.
- When somebody presses Share, the server asks them for that, too, and hears only whether a window has opened for it. It passes on how they see the map at that moment, so a link from that window can say it.
- When one of your maps has to open in your browser, the server leads the browser to its link. The command that starts the browser has only an address of this computer, made by chance and good for one visit.
  - Why: other programs on this computer can read what stands behind a command, and the key stands in the link.
  - On Linux, somebody else who has an account on the same computer gets nothing there, also when they are faster than the browser. On a Mac and on Windows nothing tells the app whose program has come.
- When that map asks for the login of a company, the server also waits until the browser comes back from there. That is good once, and for twenty minutes, and only the page that was opened knows where.
  - Why: only a browser can sign in, and only this computer has the key that stands on the list.
- For what no terminal may show, and for a yes that has to be somebody's own click, there is a window for one person. It opens on this computer only, for one visit, and what stands in it comes only to the browser that was led there. When that page is closed, the window is over.
  - Why: an AI can read what stands in a terminal, and somebody's spare key is for nobody else. And in the wiki itself a click can come from every program on this computer.
- Whoever shares it hears who can get in, what they can do there, and how many questions from before are open to them.
  - Why: somebody may have written them when nobody else could read them.

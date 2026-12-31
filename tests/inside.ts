// A small map with a box that has a map of its own. In the tests it stands in many places.

/** The page of that box. */
export const WITH_ITS_OWN = "parts/rooms";
export const itsMapOf = (address: string): string => `https://systemmapwiki.me/${address}`;

/** "itsMap" is what stands behind "map:", so the address, and perhaps a version. */
export const office = (itsMap: string, name = "The office"): Record<string, string> => ({
  "map.json": JSON.stringify({ format: 2, name, opens: "office", responsible: "the office manager", keptBy: "Claude" }, null, 2),
  "parts/office.md": "---\nresponsible for: a day on which everybody can work\n---\n# Office\n",
  "parts/reception.md": "---\ninside: office\nresponsible for: saying hello\n---\n# Reception\n",
  "parts/rooms.md": `---\ninside: office\nresponsible for: a room for whoever needs one\ntalk to: whoever books the rooms, in the front office\nmap: ${itsMap}\n---\n# The rooms\n`,
  "arrows/a-room-please.md": "---\nfrom: reception\nto: rooms\ngets: a room, or a no\n---\n# A room, please\n\n## What the reception can count on\n\n- A yes is said once.\n",
});

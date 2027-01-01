// A map that asks for the login of a company, in a terminal: what its owner says and reads first, and what everybody else hears who hasn't signed in there.

import { writeFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { aLogin, type ALogin, CLIENT, isOnline } from "../../tests/a-company-login.ts";
import { aHub, type Hub } from "../../tests/a-hub.ts";
import { aProject, type By, empty, lineIn, linkIn, type, works } from "../../tests/a-terminal.ts";
import { comesBackTo, type Link, readLink, signIn, wayToSignIn, whatItSaid } from "../links/index.ts";

const NAME = "An example: booking a meeting room";
const WHERE = "login.example.com";
const PAGE = "https://github.com/smallboxlabs/system-map-wiki/blob/main/docs/company-login.md";

let hub: Hub;
let company: ALogin;
let ends: () => void;
let [anna, marta]: By[] = [];
let [folder, toRead, short] = ["", "", ""];
beforeEach(async () => {
  [hub, company] = [await aHub(), aLogin()];
  company.pages.push(comesBackTo(hub.address, company.issuer));
  hub.logins.set(company.issuer, company);
  ends = isOnline(company);
  [anna, marta] = ["Anna", "Marta"].map((name) => ({ home: empty(`${name}'s home`) })) as [By, By];
  folder = aProject();
  toRead = linkIn(await works(folder, ["link", "--hub", hub.address, "--yes"], anna));
  short = new URL(toRead).pathname.slice(1, 8);
});
afterEach(async () => {
  ends();
  await hub.close();
});

const nowhere = () => empty("nowhere");
const there = () => [...hub.there.entries()].find(([at]) => at.startsWith(`maps/${short}`))![1];
const askFor = (...more: string[]) => works(nowhere(), ["people", short, "--company-login", company.issuer, "--client", CLIENT, ...more, "--yes"], anna!);
async function letsIn(name: string, by: By, ...more: string[]) {
  const link = linkIn(await works(nowhere(), ["people", short, "--invite", name, ...more], anna!));
  await works(nowhere(), ["open", "--yes"], { ...by, pastes: link });
  await works(nowhere(), ["people", short], anna!);
}
/** Somebody opens it in their browser, signs in at the company there, and the command says what has happened. */
async function opensAndSignsIn(by: By, name: string): Promise<string> {
  const went: string[] = [];
  const says = await works(nowhere(), ["links", short, "--open"], { ...by, browse: async (address) => void went.push((await fetch(address, { redirect: "manual" })).headers.get("location")!) });
  const link = readLink(went[0]!) as Link;
  const way = (await wayToSignIn(link, { withAnother: false }))!;
  const said = (await whatItSaid(company.signsIn(way.to, name), way.keeps)) as { token: string };
  await signIn(link, said.token);
  return says;
}

describe("the login of a company [system-map: parts/commands, arrows/give-me-a-link, arrows/keep-this-locked-map]", () => {
  test("its owner reads what changes for whom, and which address has to stand in that login. Nothing changes before a yes", async () => {
    const before = JSON.stringify(there());
    const { status, says, complains } = await type(nowhere(), ["people", short, "--company-login", company.issuer, "--client", CLIENT], anna!);
    expect(says).toBe(
      `${NAME}, version 1, sent on 31 December 2026

From then on nobody but you gets in at this map who hasn't signed in at ${WHERE}, too: with a link, from the list, on a phone and with an AI. Whoever gets in also has to sign in there, every twelve hours. Who gets in at all, and what they can do, stays as it is.

So whoever leaves your company gets in no more, twelve hours later at the most. You are different, because the map is yours. When you leave, give it to somebody else first.

That login leads people back to this address, letter by letter. So it has to stand there first, for ${CLIENT}:

  ${hub.address}/login/login.example.com/the-company

How that goes, step by step: ${PAGE}`,
    );
    expect([status, JSON.stringify(there())]).toEqual([1, before]);
    expect(lineIn(complains)).toEqual(["people", short, "--company-login", company.issuer, "--client", CLIENT, "--yes"]);
    expect(await works(nowhere(), lineIn(complains)!, anna!)).toContain(
      `The map asks for this login now. You see nothing of it yourself. So try it as somebody else would: open one of its links in a private window, and sign in there. When that doesn't work, this takes it away again: npx system-map-wiki people ${short} --no-company-login`,
    );
    expect(there().login).toEqual({ issuer: company.issuer, client: CLIENT, scope: "openid", type: "code", only: {} });
  });

  test("it stands on the list of the map from then on, for people and for programs, and each invitation says it", async () => {
    await askFor("--only", "groups=a team, department=Books");
    const says = await works(nowhere(), ["people", short], anna!);
    expect(says).toContain(`The map asks for the login at ${WHERE}. Whoever gets in also has to sign in there, every twelve hours, and only when it says groups=a team and department=Books about them. Only the owner doesn't have to.`);
    expect(says).toContain(`To ask for no login any more: npx system-map-wiki people ${short} --no-company-login`);
    expect(says).not.toContain("--company-login,");
    expect(JSON.parse(await works(nowhere(), ["people", short, "--json"], anna!))).toMatchObject({ login: { issuer: company.issuer, only: { groups: "a team", department: "Books" } } });
    const invited = await works(nowhere(), ["people", short, "--invite", "Marta"], anna!);
    expect(invited).toContain(`With a yes they can read it and ask and answer. Before the map opens, they also sign in at ${WHERE}.`);
    expect((await type(nowhere(), ["open"], { ...marta!, pastes: linkIn(invited) })).says).toContain(`The map also asks for the login of a company. So before it opens, you sign in at ${WHERE}, in a browser.`);
  });

  test("they take it away again in the same way", async () => {
    expect(await works(nowhere(), ["people", short], anna!)).toContain(`To let in only those who have signed in at your company, too: npx system-map-wiki people ${short} --company-login, and behind it what ${PAGE} says`);
    expect(await works(nowhere(), ["people", short, "--no-company-login"], anna!)).toBe("This map asks for no login.");
    await askFor();
    const { says, complains } = await type(nowhere(), ["people", short, "--no-company-login"], anna!);
    expect(says).toBe(`${NAME}, version 1, sent on 31 December 2026\n\nEverybody who has a link to this map, or a place on its list, would get in again without signing in at ${WHERE}. That holds for people who have left your company, too.`);
    expect(there().login).not.toBeNull();
    expect(await works(nowhere(), lineIn(complains)!, anna!)).toContain("The map asks for no login any more.");
    expect(there().login).toBeNull();
  });

  test.each([
    [["login.example.com", "--client", "1"], `"login.example.com" is no address of a login. It begins with https://, such as https://login.microsoftonline.com/<number of your company>/v2.0`],
    [[""], `"" is no address of a login. It begins with https://, such as https://login.microsoftonline.com/<number of your company>/v2.0`],
    [["https://login.example.com"], "Say what our page is called at that login, too. Whoever registers it there gets a number or a name for it: --client <number>"],
    [["https://login.example.com", "--client", "1", "--only", "Books"], "Say it with the word that the login uses, such as --only hd=example.com"],
    [["https://accounts.google.com", "--client", "1"], "Everybody can have an account at Google. So say for whose people the map is: --only hd=example.com"],
  ])("%j says nothing that a hub could ask for, so they hear how it goes", async (typed, why) => {
    const { status, complains } = await type(nowhere(), ["people", short, "--company-login", ...typed], anna!);
    expect([status, complains]).toEqual([1, `${why}\nHow it goes, step by step: ${PAGE}`]);
  });

  test("Google answers a page in its own way, and the app knows that", async () => {
    const google = aLogin({ issuer: "https://accounts.google.com" });
    hub.logins.set(google.issuer, google);
    const typed = ["people", short, "--company-login", "https://accounts.google.com/", "--client", "1-a.apps.googleusercontent.com", "--only", "hd=example.com"];
    const { says, complains } = await type(nowhere(), typed, anna!);
    expect(says).toContain(`  ${hub.address}/login/accounts.google.com\n`);
    await works(nowhere(), lineIn(complains)!, anna!);
    expect(there().login).toEqual({ issuer: "https://accounts.google.com", client: "1-a.apps.googleusercontent.com", scope: "openid email", type: "id_token", only: { hd: "example.com" } });
  });

  test("only the owner can say it, also when somebody else looks after the list", async () => {
    await letsIn("Marta", marta!, "--may", "people");
    for (const args of [["--company-login", company.issuer, "--client", CLIENT, "--yes"], ["--no-company-login", "--yes"]]) expect(await type(nowhere(), ["people", short, ...args], marta!)).toMatchObject({ status: 1, complains: "Only whoever the map belongs to can say for which login it asks." });
    expect(there().login).toBeUndefined();
  });

  test("a login that the hub can't reach changes nothing, and they hear why", async () => {
    company.isSilent = true;
    const { status, complains } = await type(nowhere(), ["people", short, "--company-login", company.issuer, "--client", CLIENT, "--yes"], anna!);
    expect([status, complains, there().login]).toEqual([1, `${new URL(hub.address).host} says: ${WHERE} doesn't say right now how somebody signs in there.`, undefined]);
  });
});

describe("somebody on the list of such a map [system-map: parts/commands, arrows/open-this-link, arrows/what-stands-at-this-address]", () => {
  const how = () => `It asks for the login of a company. Open it in your browser, and sign in at ${WHERE} there. That counts for twelve hours: npx system-map-wiki links ${short} --open`;
  let hers = "";
  beforeEach(async () => {
    await letsIn("Marta", marta!, "--may", "ask, change");
    hers = nowhere();
    await works(hers, ["fetch", short], marta!);
    await askFor();
  });

  test("sees in their list what is missing, signs in once in their browser, and then everything works on their computer", async () => {
    expect(await works(nowhere(), ["links"], marta!)).toContain(how());
    expect(JSON.parse(await works(nowhere(), ["links", "--json"], marta!))).toMatchObject({ maps: [{ name: NAME, wrong: how(), asked: null, can: ["read"] }] });
    expect(await opensAndSignsIn(marta!, "Maria")).toBe(`"${NAME}" is open in your browser. It asks for the login of a company. So before you see it, sign in at ${WHERE} there. That counts for twelve hours, here too.`);
    expect(await works(nowhere(), ["links"], marta!)).not.toContain("It asks for the login");
    expect(await opensAndSignsInAgain()).toBe(`"${NAME}" is open in your browser.`);
    hub.later(12);
    expect(await works(nowhere(), ["links"], marta!)).toContain(how());
  });
  const opensAndSignsInAgain = () => works(nowhere(), ["links", short, "--open"], { ...marta!, browse: async (address) => void (await fetch(address, { redirect: "manual" })) });

  test("sends nothing and asks nothing before that, and hears each time what to do", async () => {
    const office = nowhere();
    writeFileSync(path.join(office, "to-ask.json"), JSON.stringify([{ at: "parts/desk", who: "Marta", words: "Who tells the guest?" }]));
    const before = JSON.stringify(there());
    const once = `This map asks for the login of a company, and you haven't signed in there in the last twelve hours. This opens the map in your browser, and there you sign in at ${WHERE}: npx system-map-wiki links ${short} --open\nAfter that, do this here once more.`;
    for (const [args, where, says] of [
      [["questions", "to-ask.json", "--of", short], office, `${how()}\nAfter that, type this once more.`],
      [["questions", "--of", short], nowhere(), `${how()}\nAfter that, type this once more.`],
      [["link", "--yes"], hers, `Nothing was sent. ${how()}\nAfter that, type this once more.`],
      [["links", short], nowhere(), once],
      [["links", short, "--copy"], nowhere(), once],
      [["people", short], nowhere(), once],
    ] as [string[], string, string][]) expect([args, await type(where, args, marta!)]).toMatchObject([args, { status: 1, complains: says }]);
    expect(JSON.stringify(there())).toBe(before);
    await opensAndSignsIn(marta!, "Maria");
    expect(JSON.parse(await works(nowhere(), ["questions", "--of", short], marta!))).toMatchObject({ map: NAME, version: 1 });
  });

  test("whoever has a link opens it in a terminal, and hears that only a browser can sign in", async () => {
    const { status, complains } = await type(nowhere(), ["open"], { ...marta!, pastes: toRead });
    expect([status, complains]).toEqual([1, `This map asks for the login of a company. Open its link in a browser, and sign in at ${WHERE} there.`]);
  });
});

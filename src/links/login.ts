// How somebody signs in at the login of a company, when a map asks for that. Only a browser can. It goes to that login, and that one leads it back to a small page
// of the hub, which gets what the login says about them. The hub checks that. docs/links.md says all of it, under "The login of a company".

import { giveToken, type Login, type Place, whereToSignIn } from "./hub.ts";
import { shownBy } from "./keys.ts";
import { byChance, inBase64, inLetters, KEY, OWN } from "./letters.ts";
import { hubOf, type Link } from "./link.ts";
import { type No, sha256, utf8 } from "./lock.ts";

/** Microsoft Entra ID gives each company a number that no other one has, and it stands in the address of its login. */
const AT_ENTRA = /^https:\/\/login\.microsoftonline\.com\/([\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})\/v2\.0$/;
/**
 * Where a login leads people back: each one to an address of its own. Whoever runs a login themselves could otherwise send people on to the one of a company, and
 * this page would bring them what that one has said. It is registered there letter by letter, so none of this may ever change. And no name stands in it: an address
 * of ours with the name of another login in it looks as if we imitated that one, and a browser stops people there. At Entra it has the number of the company, so
 * whoever registers our page can write it down without us. Every other login gets 22 letters, made from its address.
 */
export const comesBackTo = async (hub: string, issuer: string): Promise<string> => `${hub}/back/${AT_ENTRA.exec(issuer)?.[1] ?? inLetters((await sha256(utf8(issuer))).slice(0, KEY))}`;
const hostOf = ({ issuer }: Pick<Login, "issuer">): string => new URL(issuer).host;

/** What this browser has to know again when somebody comes back. Nobody else ever gets it. */
export type OnTheWay = { state: string; verifier: string; token: string; client: string; issuer: string; back: string };

const placeOf = (link: Link): Place => ({ hub: hubOf(link), kind: "maps", address: link.address });
/** As the login hears it: the hash of what this browser shows when it comes with the code. So a code alone is worth nothing. */
const challengeOf = async (verifier: string) => inBase64(await sha256(utf8(verifier))).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

/** Where this browser goes now. "withAnother": they want to sign in with another account than the one that this login knows already. Null: the map asks for no login any more, or this link opens nothing. */
export async function wayToSignIn(link: Link, { withAnother }: { withAnother: boolean }): Promise<{ to: string; keeps: OnTheWay } | null> {
  const its = await whereToSignIn(placeOf(link), (await shownBy(link)).proof);
  if (!its) return null;
  const { issuer, authorize, token, client, scope, type, mode, another, nonce } = its;
  const [state, verifier, back, to] = [byChance(KEY), byChance(OWN), await comesBackTo(link.hub, issuer), new URL(authorize)];
  const asks = {
    client_id: client, redirect_uri: back, response_type: type, scope, state, nonce,
    ...(type === "code" && { code_challenge: await challengeOf(verifier), code_challenge_method: "S256", ...(mode === "fragment" && { response_mode: mode }) }),
    ...(withAnother && { prompt: another }),
  };
  for (const [name, value] of Object.entries(asks)) to.searchParams.set(name, value);
  return { to: to.href, keeps: { state, verifier, token, client, issuer, back } };
}

const PATIENCE = 15_000;
const LONGEST = 300;
const NOT_FROM_HERE = "This sign-in wasn't begun in this window, or it is over already. Open the map once more, and sign in there.";
const ANOTHER_LOGIN = "This answer comes from another login than the one that the map asks for. So nobody has got it, and you aren't signed in.";
const inOneLine = (text: string) => {
  const letters = [...text.replace(/[\s\p{C}]+/gu, " ").trim()];
  return letters.length > LONGEST ? `${letters.slice(0, LONGEST).join("")} …` : letters.join("");
};

/** What the login has said, as it stands in the address to which it has led this browser back. "kept" is what was written down here before, or null. */
export async function whatItSaid(address: string, kept: OnTheWay | null): Promise<{ token: string } | No> {
  const here = new URL(address);
  const behind = new URLSearchParams(here.hash.slice(1));
  const its = behind.has("state") ? behind : here.searchParams;
  const [iss, error, code, atOnce] = ["iss", "error", "code", "id_token"].map((name) => its.get(name));
  if (!kept || its.get("state") !== kept.state) return { cannot: NOT_FROM_HERE };
  if (here.origin + here.pathname !== kept.back || (iss && iss !== kept.issuer)) return { cannot: ANOTHER_LOGIN };
  const says = (what: unknown, why: unknown) => ({ cannot: `${hostOf(kept)} says: ${inOneLine(String(why || what || "no"))}` });
  if (error) return says(error, its.get("error_description"));
  if (atOnce) return { token: atOnce };
  if (!code) return { cannot: `${hostOf(kept)} has sent you back without an answer. Sign in once more.` };
  const asks = new URLSearchParams({ grant_type: "authorization_code", code, client_id: kept.client, redirect_uri: kept.back, code_verifier: kept.verifier });
  try {
    const answer = await fetch(kept.token, { method: "POST", body: asks, credentials: "omit", redirect: "error", signal: AbortSignal.timeout(PATIENCE) });
    const said = (await answer.json()) as Record<string, unknown>;
    return typeof said["id_token"] === "string" ? { token: said["id_token"] } : says(said["error"], said["error_description"]);
  } catch {
    return { cannot: `${hostOf(kept)} knows you, and it gives this page no answer. Try it once more. When that doesn't help, tell whoever owns the map: our page has to stand in that login as one that runs in a browser.` };
  }
}

/** The hub gets it, checks it, and throws it away. From now on the map opens in this browser, for twelve hours. What comes back lets their computers in, too, when one of them brings it to the hub. */
export const signIn = async (link: Link, token: string): Promise<string | null> => giveToken(placeOf(link), (await shownBy(link)).proof, token);

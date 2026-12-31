// A lock with two halves: whoever has the open half locks something, and only the closed half opens it. It is HPKE as RFC 9180 describes it, in its mode with
// a shared secret, with X25519, HKDF-SHA-256 and AES-128-GCM. The examples of the RFC stand in the test. Everything else that System Map Wiki locks, it locks
// with one key (lock.ts).

type Bytes = Uint8Array<ArrayBuffer>;
type Half = Awaited<ReturnType<typeof crypto.subtle.importKey>>;
type Pair = { privateKey: Half; publicKey: Half };

/** What both sides know. "psk" is the secret that they share, and "aad" isn't locked, but nobody can change it without being noticed. */
export type Both = { info: Bytes; psk: Bytes; pskId: Bytes; aad: Bytes };

const text = (words: string): Bytes => new TextEncoder().encode(words);
export const join = (...parts: Uint8Array[]): Bytes => {
  const all = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let at = 0;
  for (const part of parts) (all.set(part, at), (at += part.length));
  return all;
};

/** Which of the RFC's ways this is: its number 32 for X25519, 1 for HKDF-SHA-256 and 1 for AES-128-GCM. */
const [KEM, SUITE] = [join(text("KEM"), Uint8Array.of(0, 32)), join(text("HPKE"), Uint8Array.of(0, 32, 0, 1, 0, 1))];
const WITH_A_SECRET = 1;
export const HALF = 32;
const NONE = new Uint8Array();

/* ---------- the two halves ---------- */

const X25519 = { name: "X25519" };
const PKCS8 = Uint8Array.of(0x30, 0x2e, 2, 1, 0, 0x30, 5, 6, 3, 0x2b, 0x65, 0x6e, 4, 0x22, 4, 0x20); // what stands in front of 32 bytes, so that others take them for such a key

/** Any 32 bytes are a closed half. */
async function pairOf(closed: Bytes): Promise<Pair> {
  const privateKey = await crypto.subtle.importKey("pkcs8", join(PKCS8, closed), X25519, true, ["deriveBits"]);
  const { x } = await crypto.subtle.exportKey("jwk", privateKey);
  const open = Uint8Array.from(atob(x!.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));
  return { privateKey, publicKey: await crypto.subtle.importKey("raw", open, X25519, true, []) };
}
const openHalf = async ({ publicKey }: Pair): Promise<Bytes> => new Uint8Array(await crypto.subtle.exportKey("raw", publicKey));
/** The open half that belongs to this closed one. */
export const openHalfOf = async (closed: Bytes): Promise<Bytes> => openHalf(await pairOf(closed));

/* ---------- from what both know to one key ---------- */

async function hmac(key: Bytes, bytes: Bytes): Promise<Bytes> {
  const its = await crypto.subtle.importKey("raw", key.length ? key : new Uint8Array(32), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); // no key is the same as 32 times nothing
  return new Uint8Array(await crypto.subtle.sign("HMAC", its, bytes));
}
const extract = (suite: Bytes, salt: Bytes, label: string, bytes: Bytes) => hmac(salt, join(text("HPKE-v1"), suite, text(label), bytes));
/** Up to 32 bytes, and more than that is never needed here. */
const expand = async (suite: Bytes, secret: Bytes, label: string, info: Bytes, size: number) => (await hmac(secret, join(Uint8Array.of(0, size), text("HPKE-v1"), suite, text(label), info, Uint8Array.of(1)))).slice(0, size);

async function keyFrom(privateKey: Half, publicKey: Half, sent: Bytes, to: Bytes, { info, psk, pskId }: Both): Promise<{ key: Bytes; nonce: Bytes }> {
  const same = new Uint8Array(await crypto.subtle.deriveBits({ name: "X25519", public: publicKey }, privateKey, 256));
  const shared = await expand(KEM, await extract(KEM, NONE, "eae_prk", same), "shared_secret", join(sent, to), 32);
  const knows = join(Uint8Array.of(WITH_A_SECRET), await extract(SUITE, NONE, "psk_id_hash", pskId), await extract(SUITE, NONE, "info_hash", info));
  const secret = await extract(SUITE, shared, "secret", psk);
  return { key: await expand(SUITE, secret, "key", knows, 16), nonce: await expand(SUITE, secret, "base_nonce", knows, 12) };
}
const aes = (key: Bytes, may: "encrypt" | "decrypt") => crypto.subtle.importKey("raw", key, "AES-GCM", false, [may]);

/* ---------- locking and opening ---------- */

/** For whoever has the closed half of "to". The first 32 bytes are the open half of a pair that is used this one time. */
export async function seal(bytes: Bytes, to: Bytes, both: Both, once?: Bytes): Promise<Bytes> {
  const pair = await pairOf(once ?? crypto.getRandomValues(new Uint8Array(HALF)));
  const sent = await openHalf(pair);
  const { key, nonce } = await keyFrom(pair.privateKey, await crypto.subtle.importKey("raw", to, X25519, false, []), sent, to, both);
  return join(sent, new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, additionalData: both.aad }, await aes(key, "encrypt"), bytes)));
}

/** Throws, when it doesn't open. */
export async function unseal(sealed: Bytes, closed: Bytes, both: Both): Promise<Bytes> {
  const [sent, locked, mine] = [sealed.slice(0, HALF), sealed.slice(HALF), await pairOf(closed)];
  const { key, nonce } = await keyFrom(mine.privateKey, await crypto.subtle.importKey("raw", sent, X25519, false, []), sent, await openHalf(mine), both);
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce, additionalData: both.aad }, await aes(key, "decrypt"), locked));
}

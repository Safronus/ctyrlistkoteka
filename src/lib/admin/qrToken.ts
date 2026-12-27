import { randomBytes } from "node:crypto";

/**
 * Tokens for the /go/<token> redirect.
 *
 * Unambiguous alphabet (no 0/O/1/l/I): tokens occasionally get read by a
 * human off a printed URL, and a typo must never land on someone else's
 * code. Page codes use eight characters, CaSQB codes six — one QR
 * version smaller, which matters on a business card.
 */
const TOKEN_ALPHABET =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

/** Largest multiple of the alphabet size that fits in a byte. Bytes at
 *  or above it are thrown away (rejection sampling): a plain `byte % 57`
 *  would make the first 28 characters 25 % likelier than the rest. */
const UNBIASED_LIMIT = 256 - (256 % TOKEN_ALPHABET.length);

export function genQrToken(
  length: number,
  random: (size: number) => Uint8Array = randomBytes,
): string {
  let s = "";
  while (s.length < length) {
    for (const b of random(length)) {
      if (b >= UNBIASED_LIMIT) continue;
      s += TOKEN_ALPHABET[b % TOKEN_ALPHABET.length];
      if (s.length === length) break;
    }
  }
  return s;
}

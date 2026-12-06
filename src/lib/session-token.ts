import { randomInt } from "node:crypto";

const TOKEN_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/**
 * Menghasilkan token akses ujian acak dengan huruf & angka yang tidak membingungkan.
 */
export function generateAccessToken(length = 6): string {
  let token = "";
  for (let i = 0; i < length; i += 1) {
    token += TOKEN_ALPHABET[randomInt(0, TOKEN_ALPHABET.length)];
  }
  return token;
}

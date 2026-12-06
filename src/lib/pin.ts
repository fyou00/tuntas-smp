import { randomInt } from "node:crypto";

const SIX_DIGIT_PIN_REGEX = /^\d{6}$/;

/**
 * Menghasilkan PIN acak 6 digit yang aman secara kriptografis.
 */
export function generateStudentPin(): string {
  return randomInt(100000, 1000000).toString();
}

/**
 * Memvalidasi apakah string PIN tepat terdiri dari 6 digit angka.
 */
export function isValidSixDigitPin(pin: string): boolean {
  return SIX_DIGIT_PIN_REGEX.test(pin);
}

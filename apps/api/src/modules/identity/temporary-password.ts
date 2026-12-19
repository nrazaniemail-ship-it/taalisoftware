import { randomInt } from 'node:crypto';

// No 0/O/1/l/I so the password can be read from an e-mail without ambiguity.
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const ALPHABET = `${UPPER}${LOWER}${DIGITS}`;
const GROUPS = 4;
const GROUP_LENGTH = 4;

function pick(source: string): string {
  return source[randomInt(source.length)] as string;
}

/**
 * Cryptographically random one-time password, formatted XXXX-XXXX-XXXX-XXXX
 * (16 symbols from a 57-symbol alphabet, about 93 bits of entropy) and
 * guaranteed to contain an upper-case letter, a lower-case letter and a digit.
 * It is shown only in the e-mail and is stored exclusively as an Argon2id hash.
 */
export function generateTemporaryPassword(): string {
  for (;;) {
    let raw = '';
    for (let i = 0; i < GROUPS * GROUP_LENGTH; i += 1) raw += pick(ALPHABET);
    if (/[A-Z]/.test(raw) && /[a-z]/.test(raw) && /[2-9]/.test(raw)) {
      return (raw.match(new RegExp(`.{${GROUP_LENGTH}}`, 'g')) as string[]).join('-');
    }
  }
}

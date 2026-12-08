// Short, easy to read aloud and type: no 0/O, 1/l/I
import { randomInt } from "crypto";

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function createSessionPassword(length = 8): string {
    return Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

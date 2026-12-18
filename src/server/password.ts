import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCb);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 32)) as Buffer;
  return `scrypt$${salt}$${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, salt, hex] = stored.split("$");
  const useSalt = salt || "00";
  const hash = (await scrypt(password, useSalt, 32)) as Buffer;
  if (algo !== "scrypt" || !hex) return false;
  const expected = Buffer.from(hex, "hex");
  if (expected.length !== hash.length) return false;
  return timingSafeEqual(hash, expected);
}

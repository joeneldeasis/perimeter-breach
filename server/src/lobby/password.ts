import { createHash, randomBytes } from "node:crypto";

export function hashPassword(password: string): string {
  return createHash("sha256").update(password, "utf8").digest("hex");
}

export function verifyPassword(password: string, hash: string | null | undefined): boolean {
  if (!hash) {
    return true;
  }
  if (!password) {
    return false;
  }
  return hashPassword(password) === hash;
}

export function generateInviteCode(): string {
  return randomBytes(3).toString("hex").toUpperCase();
}
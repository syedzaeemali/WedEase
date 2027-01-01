import type { Credential } from "../../domain/auth.ts";

export interface PasswordHasher {
  verify(password: string, credential: Credential): Promise<boolean>;
  create(userId: string, password: string): Promise<Credential>;
}

const ITERATIONS = 210_000;

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(hex.match(/../g) ?? [], (byte) => Number.parseInt(byte, 16));
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Salted PBKDF2-SHA-256 through the browser's Web Crypto API. */
export class Pbkdf2PasswordHasher implements PasswordHasher {
  async verify(password: string, credential: Credential): Promise<boolean> {
    return (await this.derive(password, credential.salt)) === credential.hash;
  }

  async create(userId: string, password: string): Promise<Credential> {
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    return { id: userId, salt, hash: await this.derive(password, salt) };
  }

  private async derive(password: string, salt: string): Promise<string> {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: fromHex(salt), iterations: ITERATIONS }, key, 256,
    );
    return toHex(new Uint8Array(bits));
  }
}

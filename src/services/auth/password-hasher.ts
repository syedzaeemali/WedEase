import type { Credential } from "../../features/auth/model.ts";

export interface PasswordVerifier {
  verify(password: string, credential: Credential): Promise<boolean>;
}

const ITERATIONS = 210_000;

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(hex.match(/../g) ?? [], (byte) => Number.parseInt(byte, 16));
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Salted PBKDF2-SHA-256 through the browser's Web Crypto API. */
export class Pbkdf2PasswordVerifier implements PasswordVerifier {
  async verify(password: string, credential: Credential): Promise<boolean> {
    return (await this.derive(password, credential.salt)) === credential.hash;
  }

  private async derive(password: string, salt: string): Promise<string> {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: fromHex(salt), iterations: ITERATIONS }, key, 256,
    );
    return toHex(new Uint8Array(bits));
  }
}

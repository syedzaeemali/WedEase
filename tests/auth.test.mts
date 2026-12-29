import assert from "node:assert/strict";
import { test } from "node:test";
import { isUser, roleHome, userRoles, type Credential } from "../src/features/auth/model.ts";
import type { SessionRepository } from "../src/repositories/auth/session-repository.ts";
import { MemoryCollection } from "../src/repositories/shared/memory-collection.ts";
import { AccessDeniedError, canAccessPortal, requireVendorId } from "../src/services/auth/access-policy.ts";
import { AuthService, SignInError } from "../src/services/auth/auth-service.ts";
import { Pbkdf2PasswordVerifier } from "../src/services/auth/password-hasher.ts";
import { admin, ayesha, makeRepositories, readSeed, sana, wildflower } from "./helpers.mts";

class MemorySession implements SessionRepository {
  userId: string | null = null;
  getUserId() { return this.userId; }
  setUserId(userId: string) { this.userId = userId; }
  clear() { this.userId = null; }
}

function makeAuth() {
  const { users } = makeRepositories();
  const session = new MemorySession();
  const credentials = new MemoryCollection<Credential>(readSeed("auth/credentials.json"));
  const passwords = { verify: async (password: string) => password === "correct" };
  return { users, session, service: new AuthService(users, credentials, session, passwords) };
}

test("sign-in returns the identity for the role and keeps a session", async () => {
  const { service, session } = makeAuth();
  const identity = await service.signIn("  WILDFLOWER@wedease.example ", "correct");
  assert.equal(identity.role, "vendor");
  assert.equal(identity.vendorId, "wildflower-decor");
  assert.equal(session.userId, identity.id);
  assert.deepEqual(await service.getCurrentIdentity(), identity);
});

test("wrong password and unknown email give the same message and no session", async () => {
  const { service, session } = makeAuth();
  const messages: string[] = [];
  for (const [email, password] of [["admin@wedease.example", "wrong"], ["nobody@wedease.example", "correct"]]) {
    await assert.rejects(service.signIn(email, password), (error: Error) => {
      messages.push(error.message);
      return error instanceof SignInError;
    });
  }
  assert.equal(messages[0], messages[1]);
  assert.equal(session.userId, null);
});

test("sign-out ends the session", async () => {
  const { service } = makeAuth();
  await service.signIn("admin@wedease.example", "correct");
  service.signOut();
  assert.equal(await service.getCurrentIdentity(), null);
});

test("a deactivated user loses the current session and cannot sign in", async () => {
  const { service, users } = makeAuth();
  const identity = await service.signIn("wildflower@wedease.example", "correct");
  const user = await users.getById(identity.id);
  await users.save({ ...user!, active: false });
  assert.equal(await service.getCurrentIdentity(), null);
  await assert.rejects(service.signIn("wildflower@wedease.example", "correct"), SignInError);
});

test("every role can open only its own portal", () => {
  for (const identity of [ayesha, wildflower, sana, admin]) {
    for (const portal of userRoles) assert.equal(canAccessPortal(identity, portal), identity.role === portal);
    assert.equal(roleHome[identity.role], `/${identity.role}`);
  }
  assert.throws(() => requireVendorId(ayesha), AccessDeniedError);
  assert.throws(() => requireVendorId({ ...wildflower, vendorId: null }), /not linked/);
});

test("demo accounts are valid, linked, and store only salted hashes", async () => {
  const users = readSeed<unknown>("auth/users.json");
  assert.ok(users.every(isUser));
  const credentials = readSeed<Credential>("auth/credentials.json");
  assert.equal(credentials.length, users.length);
  assert.equal(new Set(credentials.map((item) => item.salt)).size, credentials.length);
  assert.ok(credentials.every((item) => Object.keys(item).sort().join() === "hash,id,salt"));
  const verifier = new Pbkdf2PasswordVerifier();
  assert.equal(await verifier.verify("not-the-password", credentials[0]), false);
  assert.equal(await verifier.verify("WedEase-demo-1", credentials[0]), true);
});

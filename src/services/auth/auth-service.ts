import { toIdentity, type Credential, type Identity, type User } from "../../features/auth/model.ts";
import type { SessionRepository } from "../../repositories/auth/session-repository.ts";
import type { ReadRepository } from "../../repositories/shared/collection-repository.ts";
import type { PasswordVerifier } from "./password-hasher.ts";

export class SignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SignInError";
  }
}

export class AuthService {
  private readonly users: ReadRepository<User>;
  private readonly credentials: ReadRepository<Credential>;
  private readonly session: SessionRepository;
  private readonly passwords: PasswordVerifier;

  constructor(
    users: ReadRepository<User>,
    credentials: ReadRepository<Credential>,
    session: SessionRepository,
    passwords: PasswordVerifier,
  ) {
    this.users = users;
    this.credentials = credentials;
    this.session = session;
    this.passwords = passwords;
  }

  async signIn(email: string, password: string): Promise<Identity> {
    const normalized = email.trim().toLowerCase();
    const user = (await this.users.list()).find((candidate) => candidate.email.toLowerCase() === normalized);
    const credential = user ? await this.credentials.getById(user.id) : null;
    // One message for both cases, so the form does not reveal which emails exist.
    if (!user || !credential || !(await this.passwords.verify(password, credential))) {
      throw new SignInError("Email or password is incorrect.");
    }
    if (!user.active) throw new SignInError("This account has been deactivated. Contact an administrator.");
    this.session.setUserId(user.id);
    return toIdentity(user);
  }

  /** Re-reads the user every time, so a deactivated account loses access at once. */
  async getCurrentIdentity(): Promise<Identity | null> {
    const userId = this.session.getUserId();
    if (!userId) return null;
    const user = await this.users.getById(userId);
    if (user?.active) return toIdentity(user);
    this.session.clear();
    return null;
  }

  signOut(): void {
    this.session.clear();
  }
}

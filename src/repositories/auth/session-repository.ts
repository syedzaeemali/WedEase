/** Stores only the signed-in user's ID, never a password or hash. */
export interface SessionRepository {
  getUserId(): string | null;
  setUserId(userId: string): void;
  clear(): void;
}

type SessionStoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const SESSION_KEY = "wedease.v2.session";

/** sessionStorage is per tab, so two tabs can demonstrate two roles at the same time. */
export class BrowserSessionRepository implements SessionRepository {
  private readonly getStorage: () => SessionStoragePort;

  constructor(getStorage: () => SessionStoragePort = () => window.sessionStorage) {
    this.getStorage = getStorage;
  }

  getUserId(): string | null {
    return this.getStorage().getItem(SESSION_KEY);
  }

  setUserId(userId: string): void {
    this.getStorage().setItem(SESSION_KEY, userId);
  }

  clear(): void {
    this.getStorage().removeItem(SESSION_KEY);
  }
}

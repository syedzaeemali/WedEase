const delayMs = 60;

/** Makes every service call feel like a server call. The services themselves stay free of demo timing. */
export function withDelay<T extends object>(service: T): T {
  return new Proxy(service, {
    get(target, name) {
      const member = Reflect.get(target, name, target) as unknown;
      if (typeof member !== "function") return member;
      return async (...args: unknown[]) => {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return member.apply(target, args);
      };
    },
  });
}

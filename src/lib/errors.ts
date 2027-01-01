/** Every refusal a service can make. The screen shows the message; tests check the type. */
export abstract class AppError extends Error {
  constructor(message: string, name: string) {
    super(message);
    this.name = name;
  }
}

/** Invalid input. */
export class ValidationError extends AppError {
  constructor(message: string) { super(message, "ValidationError"); }
}

/** The signed-in user may not do this. */
export class AccessDeniedError extends AppError {
  constructor(message = "You do not have permission to do that.") { super(message, "AccessDeniedError"); }
}

export class NotFoundError extends AppError {
  constructor(thing: string) { super(`That ${thing} no longer exists.`, "NotFoundError"); }
}

/** The request is valid, but it clashes with the current state (date taken, wrong status, duplicate). */
export class ConflictError extends AppError {
  constructor(message: string) { super(message, "ConflictError"); }
}

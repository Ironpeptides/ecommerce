
export class ForbiddenError extends Error {
  public readonly required: string;

  constructor(required: string) {
    super(`Missing permission: ${required}`);
    this.name = "ForbiddenError";
    this.required = required;
  }
}
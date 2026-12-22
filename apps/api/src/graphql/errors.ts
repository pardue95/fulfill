import { GraphQLError } from "graphql";
import { isValidObjectId } from "mongoose";
import type { z } from "zod";

const error = (message: string, code: string, extra: Record<string, unknown> = {}) =>
  new GraphQLError(message, { extensions: { code, ...extra } });

export const unauthenticated = () => error("You need to log in first.", "UNAUTHENTICATED");
export const forbidden = (message: string) => error(message, "FORBIDDEN");
export const notFound = (what: string) => error(`That ${what} doesn't exist.`, "NOT_FOUND");
export const badInput = (message: string, field?: string) => error(message, "BAD_USER_INPUT", field ? { field } : {});
export const tooManyAttempts = () =>
  error("Too many attempts. Please wait a few minutes and try again.", "TOO_MANY_REQUESTS");

/** Validates input against a shared rule set; the first problem becomes the error message. */
export function parseInput<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw badInput(issue?.message ?? "Invalid input", issue?.path.join("."));
  }
  return result.data;
}

/** Guards every id that arrives from a client, so a malformed one is a clean "not found". */
export function checkId(id: string, what: string): string {
  if (!isValidObjectId(id)) throw notFound(what);
  return id;
}

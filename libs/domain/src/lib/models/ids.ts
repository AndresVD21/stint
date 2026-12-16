/** Entity IDs are UUID v4 strings (ADR 0003). */
export type ProjectId = string;
export type TaskId = string;
export type EntryId = string;

/**
 * Returns a new random UUID v4 (lower-case, 36 chars) using the standard
 * `crypto.randomUUID()` global. The only impure function in the domain:
 * every other function receives IDs as arguments.
 */
export function createId(): string {
  return crypto.randomUUID();
}

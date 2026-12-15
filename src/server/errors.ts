import "server-only";
import type { ActionResult } from "@/lib/types";

/** An expected failure whose message is safe to show to the user. */
export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

/**
 * Wraps a server action body. Expected failures (AppError) become readable
 * messages; anything else is logged and replaced by a generic message so
 * internals never leak to the browser.
 */
export async function toActionResult<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (err instanceof AppError) return { ok: false, error: err.message };
    console.error("[action failed]", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

import "server-only";
import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { UserSummary } from "@/lib/types";
import { AppError } from "./errors";

/**
 * Returns the signed-in user, creating their `users` row on first visit
 * (so people who sign up through Clerk can be shared with by email).
 * Throws AppError when signed out. Cached per request.
 */
export const requireUser = cache(async (): Promise<UserSummary> => {
  const { userId } = await auth();
  if (!userId) throw new AppError("You're signed out. Please sign in again.");

  const [existing] = await db
    .select({ id: schema.users.id, email: schema.users.email, name: schema.users.name })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  if (existing) return existing;

  const clerkUser = await currentUser();
  const email = clerkUser?.primaryEmailAddress?.emailAddress?.toLowerCase();
  if (!clerkUser || !email) throw new AppError("Your account has no email address.");
  const name =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") || email.split("@")[0];

  const [created] = await db
    .insert(schema.users)
    .values({ id: userId, email, name })
    .onConflictDoUpdate({ target: schema.users.id, set: { email, name } })
    .returning({ id: schema.users.id, email: schema.users.email, name: schema.users.name });
  return created;
});

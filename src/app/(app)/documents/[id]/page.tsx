import type { Metadata } from "next";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { DocumentEditor } from "@/components/editor/DocumentEditor";
import { requireUser } from "@/server/auth";
import { getDocument } from "@/server/documents";
import { AppError } from "@/server/errors";
import type { DocDetail } from "@/lib/types";
import { documentIdSchema } from "@/lib/validation";

type Props = { params: Promise<{ id: string }> };

/** The signed-in user, or null when signed out. Other failures still throw. */
async function currentUserOrNull() {
  try {
    return await requireUser();
  } catch (err) {
    if (err instanceof AppError) return null;
    throw err;
  }
}

/** The document if the id is valid and the user can open it. Cached per request (metadata + page). */
const loadDocument = cache(async (id: string, userId: string): Promise<DocDetail | null> => {
  if (!documentIdSchema.safeParse(id).success) return null;
  return getDocument(id, userId);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const user = await currentUserOrNull();
  const doc = user ? await loadDocument(id, user.id) : null;
  return { title: doc?.title ?? "Document" };
}

export default async function DocumentPage({ params }: Props) {
  const { id } = await params;
  const user = await currentUserOrNull();
  if (!user) redirect("/sign-in");

  const doc = await loadDocument(id, user.id);
  if (!doc) notFound();

  return <DocumentEditor key={doc.id} doc={doc} />;
}

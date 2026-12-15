import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ImportButton } from "@/components/import/ImportButton";
import { DocumentSection } from "@/components/dashboard/DocumentSection";
import { FolderIcon, UsersIcon } from "@/components/dashboard/icons";
import { NewDocumentButton } from "@/components/dashboard/NewDocumentButton";
import type { UserSummary } from "@/lib/types";
import { requireUser } from "@/server/auth";
import { listDocuments } from "@/server/documents";
import { AppError } from "@/server/errors";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Documents",
};

export default async function DocumentsPage() {
  let user: UserSummary;
  try {
    user = await requireUser();
  } catch (err) {
    // Signed out (or the session has no usable account): back to sign-in.
    // Anything unexpected goes to the error boundary.
    if (err instanceof AppError) redirect("/sign-in");
    throw err;
  }

  const { owned, shared } = await listDocuments(user);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Documents</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Start a new document, import a file, or pick up one that&apos;s been shared with you.
          </p>
        </div>
        <div className="flex shrink-0 items-start gap-2 sm:justify-end">
          <ImportButton />
          <NewDocumentButton />
        </div>
      </header>

      <div className="mt-10 space-y-10">
        <DocumentSection
          id="my-documents"
          title="My documents"
          description="Documents you own. Only you can delete them."
          icon={<FolderIcon />}
          docs={owned}
          empty={{
            title: "No documents yet",
            body: "Create one with New document, or import a .txt, .md or .docx file.",
          }}
        />
        <DocumentSection
          id="shared-with-me"
          title="Shared with me"
          description="Documents other people have given you access to."
          icon={<UsersIcon />}
          docs={shared}
          empty={{
            title: "Nothing shared with you yet",
            body: "When someone shares a document with you, it appears here.",
          }}
        />
      </div>
    </div>
  );
}

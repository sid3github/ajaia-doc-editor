"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createDocumentAction } from "@/app/actions/documents";
import { Button } from "@/components/ui/Button";
import { PlusIcon } from "./icons";

/** Creates an empty document and opens it. Stays "Creating…" until the editor loads. */
export function NewDocumentButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function create() {
    setError(null);
    startTransition(async () => {
      const result = await createDocumentAction();
      if (result.ok) {
        router.push(`/documents/${result.data.id}`);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <Button
        variant="primary"
        onClick={create}
        disabled={pending}
        aria-describedby={error ? "new-document-error" : undefined}
      >
        <PlusIcon />
        {pending ? "Creating…" : "New document"}
      </Button>
      {error && (
        <p id="new-document-error" role="alert" className="max-w-64 text-right text-xs text-danger">
          Couldn&apos;t create a document. {error}
        </p>
      )}
    </div>
  );
}

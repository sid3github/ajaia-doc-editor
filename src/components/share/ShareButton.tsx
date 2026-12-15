"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ShareDialog } from "./ShareDialog";

/**
 * Editor-header entry point for sharing. Owners get a primary "Share" button
 * that manages access; everyone else gets "People", a read-only list.
 */
export function ShareButton({ documentId, canManage }: { documentId: string; canManage: boolean }) {
  const [open, setOpen] = useState(false);
  // Button doesn't forward refs, so remember the trigger element on click.
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  function handleClose() {
    setOpen(false);
    // Return focus to the control that opened the dialog.
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  return (
    <>
      <Button
        variant={canManage ? "primary" : "secondary"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(e) => {
          triggerRef.current = e.currentTarget;
          setOpen(true);
        }}
      >
        <PeopleIcon />
        {canManage ? "Share" : "People"}
      </Button>
      {open && <ShareDialog documentId={documentId} canManage={canManage} onClose={handleClose} />}
    </>
  );
}

function PeopleIcon() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="6" cy="5.5" r="2.5" />
      <path d="M1.5 13.5c0-2.3 2-4 4.5-4s4.5 1.7 4.5 4" />
      <path d="M10.5 3.2a2.5 2.5 0 0 1 0 4.6" />
      <path d="M12 9.8c1.5.5 2.5 1.9 2.5 3.7" />
    </svg>
  );
}

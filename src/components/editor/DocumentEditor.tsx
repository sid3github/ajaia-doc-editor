"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { ShareButton } from "@/components/share/ShareButton";
import { canEdit } from "@/lib/access";
import { editorExtensions } from "@/lib/editor/extensions";
import type { DocDetail, Role } from "@/lib/types";
import { AlertIcon, ArrowLeftIcon, EyeIcon } from "./icons";
import { SaveStatus } from "./SaveStatus";
import { TitleField } from "./TitleField";
import { Toolbar } from "./Toolbar";
import { useAutosave } from "./useAutosave";
import "./editor.css";

const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  editor: "Can edit",
  viewer: "View only",
};

// Module-level so the editor doesn't see "new" props on every render.
const EDITOR_PROPS = {
  editable: {
    attributes: { class: "doc-prose", "aria-label": "Document content", "aria-multiline": "true" },
  },
  readOnly: {
    attributes: {
      class: "doc-prose",
      "aria-label": "Document content",
      "aria-multiline": "true",
      "aria-readonly": "true",
    },
  },
};

function isEmptyDoc(doc: DocDetail["content"]) {
  const blocks = doc.content ?? [];
  return blocks.length === 0 || (blocks.length === 1 && !blocks[0].content);
}

export function DocumentEditor({ doc }: { doc: DocDetail }) {
  const router = useRouter();
  const editable = canEdit(doc.role);

  const editor = useEditor({
    extensions: editorExtensions,
    content: doc.content,
    editable,
    // Rendered on the server first: create the editor on the client only.
    immediatelyRender: false,
    // A brand-new, empty document is ready for typing.
    autofocus: editable && isEmptyDoc(doc.content) ? "start" : false,
    editorProps: editable ? EDITOR_PROPS.editable : EDITOR_PROPS.readOnly,
  });

  const isEmpty = useEditorState({ editor, selector: ({ editor: e }) => e?.isEmpty ?? false });
  const autosave = useAutosave(doc.id, editable ? editor : null, doc.updatedAt);

  /** Clicks in the sheet's padding place the caret at the nearest spot in the text. */
  function handleSheetMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (!editor || !editable || event.button !== 0) return;
    const dom = editor.view.dom;
    if (dom.contains(event.target as Node)) return;
    event.preventDefault();
    const rect = dom.getBoundingClientRect();
    if (event.clientY >= rect.bottom) {
      editor.chain().focus("end").run();
      return;
    }
    const left = Math.min(Math.max(event.clientX, rect.left + 1), rect.right - 1);
    const top = Math.min(Math.max(event.clientY, rect.top + 1), rect.bottom - 1);
    const hit = editor.view.posAtCoords({ left, top });
    if (hit) editor.chain().focus().setTextSelection(hit.pos).run();
    else editor.chain().focus("end").run();
  }

  /** Finish saving before going back, so the list shows the latest version. */
  async function handleBack(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    if (!autosave.hasUnsaved()) return;
    event.preventDefault();
    await autosave.flush();
    router.push("/documents");
  }

  const isOwner = doc.role === "owner";

  return (
    <div className="flex flex-1 flex-col">
      {/* Sticky sub-header: sits under the app header (which can set --app-header-height). */}
      <div className="sticky top-[var(--app-header-height,0px)] z-20 border-b border-line bg-canvas/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1080px] items-center gap-2 px-3 py-2.5 sm:gap-4 sm:px-6">
          <Link
            href="/documents"
            onClick={handleBack}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink"
          >
            <ArrowLeftIcon />
            <span className="sr-only sm:not-sr-only">Documents</span>
          </Link>

          <div className="min-w-0 flex-1">
            <TitleField
              documentId={doc.id}
              initialTitle={doc.title}
              editable={editable}
              onCommitted={() => editor?.commands.focus()}
            />
            <div className="flex min-w-0 items-center gap-1.5 px-1.5 text-xs text-ink-faint">
              {editable && (
                <>
                  <SaveStatus state={autosave} onRetry={() => void autosave.flush()} />
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="truncate">
                {isOwner ? ROLE_LABEL.owner : `Owned by ${doc.owner.name} · ${ROLE_LABEL[doc.role]}`}
              </span>
            </div>
          </div>

          <div className="shrink-0">
            <ShareButton documentId={doc.id} canManage={isOwner} />
          </div>
        </div>

        {editable && (
          <div className="overflow-x-auto px-3 pb-2.5 [scrollbar-width:none] sm:px-6">
            <div className="mx-auto w-max">
              {editor ? (
                <Toolbar editor={editor} />
              ) : (
                <div aria-hidden="true" className="h-[42px] w-[340px] rounded-lg border border-line bg-surface" />
              )}
            </div>
          </div>
        )}

        {autosave.error && (
          <div className="border-t border-danger/20 bg-danger-soft">
            <div className="mx-auto flex max-w-[760px] items-start gap-2 px-4 py-2 text-sm text-danger sm:items-center">
              <span className="mt-0.5 shrink-0 sm:mt-0">
                <AlertIcon />
              </span>
              <p className="min-w-0 flex-1">
                Your latest changes aren&apos;t saved. {autosave.error}
              </p>
              <button
                type="button"
                onClick={() => void autosave.flush()}
                disabled={autosave.saving}
                className="shrink-0 rounded-md px-2 py-0.5 font-medium underline-offset-2 hover:underline disabled:opacity-50"
              >
                {autosave.saving ? "Retrying…" : "Retry"}
              </button>
            </div>
          </div>
        )}
      </div>

      <main className="flex-1 px-3 pb-24 pt-5 sm:px-6 sm:pt-10">
        {!editable && (
          <p className="mx-auto mb-4 flex max-w-[760px] items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm text-ink-muted">
            <span className="shrink-0 text-ink-faint">
              <EyeIcon />
            </span>
            <span>
              You have view-only access. Ask {doc.owner.name} if you need to make changes.
            </span>
          </p>
        )}

        <div
          onMouseDown={handleSheetMouseDown}
          data-empty={isEmpty ? "true" : undefined}
          data-readonly={editable ? undefined : "true"}
          className={`doc-sheet mx-auto min-h-[70vh] max-w-[760px] rounded-lg border border-line bg-surface px-5 py-8 transition-colors sm:px-14 sm:py-14 ${
            editable ? "cursor-text focus-within:border-line-strong" : ""
          }`}
        >
          <EditorContent editor={editor} />
        </div>
      </main>
    </div>
  );
}

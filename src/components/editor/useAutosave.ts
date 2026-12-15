"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { saveContentAction } from "@/app/actions/editor";
import { toPlainDoc } from "@/lib/types";

const DEBOUNCE_MS = 800;
const NETWORK_ERROR = "Couldn't reach the server. Check your connection.";

export type SaveState = {
  /** A save request is in flight. */
  saving: boolean;
  /** There are edits the server hasn't confirmed yet. */
  dirty: boolean;
  /** Message from the last failed save; cleared by the next successful one. */
  error: string | null;
  /** ISO time of the last confirmed save (starts at the document's updatedAt). */
  lastSavedAt: string;
};

/**
 * Debounced autosave for one document.
 *
 * - Listens to the editor's `update` (content changed) and `blur` events itself.
 * - Saves ~800ms after the last edit, on blur, when the tab is hidden, on
 *   unmount (client-side navigation), and on ⌘S / Ctrl+S.
 * - Never sends overlapping saves: a save requested while another is in
 *   flight waits for it, then sends the latest content once.
 * - Warns before unload while anything is unsaved.
 */
export function useAutosave(documentId: string, editor: Editor | null, initialUpdatedAt: string) {
  const [state, setState] = useState<SaveState>({
    saving: false,
    dirty: false,
    error: null,
    lastSavedAt: initialUpdatedAt,
  });

  // Bookkeeping that must not trigger renders.
  const ref = useRef({
    editor: null as Editor | null,
    version: 0, // bumps on every edit
    savedVersion: 0, // latest version the server confirmed
    inFlight: null as Promise<void> | null,
    timer: null as ReturnType<typeof setTimeout> | null,
  });

  useEffect(() => {
    ref.current.editor = editor;
  }, [editor]);

  const save = useCallback(async (): Promise<void> => {
    const s = ref.current;
    if (s.timer) clearTimeout(s.timer);
    s.timer = null;
    if (s.version === s.savedVersion && !s.inFlight) return;

    // Snapshot now, in case the editor is torn down while we wait (unmount).
    const live = () => (s.editor && !s.editor.isDestroyed ? s.editor : null);
    const first = live()?.getJSON();
    let snapshot = first ? toPlainDoc(first) : undefined;
    let snapshotVersion = s.version;

    // One save at a time: wait for the current one, then send whatever is newer.
    while (s.inFlight) await s.inFlight;
    if (s.version === s.savedVersion) return;
    const current = live();
    if (current) {
      snapshot = toPlainDoc(current.getJSON());
      snapshotVersion = s.version;
    }
    if (!snapshot || snapshotVersion <= s.savedVersion) return;

    const content = snapshot;
    const version = snapshotVersion;
    setState((prev) => ({ ...prev, saving: true }));

    const request = (async () => {
      let result: Awaited<ReturnType<typeof saveContentAction>>;
      try {
        result = await saveContentAction(documentId, content);
      } catch {
        result = { ok: false, error: NETWORK_ERROR };
      }
      if (result.ok) {
        s.savedVersion = Math.max(s.savedVersion, version);
        const updatedAt = result.data.updatedAt;
        setState({
          saving: false,
          dirty: s.version !== s.savedVersion,
          error: null,
          lastSavedAt: updatedAt,
        });
      } else {
        const message = result.error;
        setState((prev) => ({ ...prev, saving: false, dirty: true, error: message }));
      }
      s.inFlight = null;
    })();
    s.inFlight = request;
    await request;
  }, [documentId]);

  const schedule = useCallback(() => {
    const s = ref.current;
    if (s.timer) clearTimeout(s.timer);
    s.timer = setTimeout(() => {
      s.timer = null;
      void save();
    }, DEBOUNCE_MS);
  }, [save]);

  /** Anything not yet confirmed by the server, including a save in flight. */
  const hasUnsaved = useCallback(() => {
    const s = ref.current;
    return s.version !== s.savedVersion || s.inFlight !== null;
  }, []);

  // Editor events.
  useEffect(() => {
    if (!editor) return;
    const onUpdate = () => {
      ref.current.version += 1;
      setState((prev) => (prev.dirty ? prev : { ...prev, dirty: true }));
      schedule();
    };
    const onBlur = () => void save();
    editor.on("update", onUpdate);
    editor.on("blur", onBlur);
    return () => {
      editor.off("update", onUpdate);
      editor.off("blur", onBlur);
    };
  }, [editor, schedule, save]);

  // Leaving or hiding the page: warn while unsaved, and push the latest content.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasUnsaved()) return;
      void save();
      event.preventDefault();
      // Older browsers need returnValue set to show the prompt.
      event.returnValue = "";
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") void save();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "s") {
        event.preventDefault(); // no browser "Save page" dialog
        void save();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [hasUnsaved, save]);

  // Unmount (client-side navigation away): send what's left.
  useEffect(() => {
    return () => {
      void save();
    };
  }, [save]);

  return { ...state, flush: save, hasUnsaved };
}

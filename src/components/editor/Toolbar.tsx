"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import {
  BoldIcon,
  BulletListIcon,
  ChevronDownIcon,
  ItalicIcon,
  OrderedListIcon,
  RedoIcon,
  UndoIcon,
  UnderlineIcon,
} from "./icons";

type BlockStyle = "paragraph" | "h1" | "h2" | "h3" | "other";

const BLOCK_OPTIONS: Array<{ value: Exclude<BlockStyle, "other">; label: string }> = [
  { value: "paragraph", label: "Text" },
  { value: "h1", label: "Heading 1" },
  { value: "h2", label: "Heading 2" },
  { value: "h3", label: "Heading 3" },
];

const noopSubscribe = () => () => {};

/** "⌘" on Apple platforms, "Ctrl+" elsewhere. Assumes Apple during SSR, corrects after hydration. */
function useModKey() {
  const isApple = useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent),
    () => true,
  );
  return isApple
    ? { mod: "⌘", shift: "⇧", alt: "⌥" }
    : { mod: "Ctrl+", shift: "Shift+", alt: "Alt+" };
}

export function Toolbar({ editor, disabled = false }: { editor: Editor; disabled?: boolean }) {
  const { mod, shift, alt } = useModKey();

  // v3 doesn't re-render on every transaction; subscribe to just what the toolbar shows.
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const block: BlockStyle = e.isActive("heading", { level: 1 })
        ? "h1"
        : e.isActive("heading", { level: 2 })
          ? "h2"
          : e.isActive("heading", { level: 3 })
            ? "h3"
            : e.isActive("paragraph")
              ? "paragraph"
              : "other";
      return {
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        underline: e.isActive("underline"),
        bulletList: e.isActive("bulletList"),
        orderedList: e.isActive("orderedList"),
        block,
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
      };
    },
  });

  function setBlock(value: BlockStyle) {
    const chain = editor.chain().focus();
    if (value === "paragraph") chain.setParagraph().run();
    else if (value === "h1") chain.setHeading({ level: 1 }).run();
    else if (value === "h2") chain.setHeading({ level: 2 }).run();
    else if (value === "h3") chain.setHeading({ level: 3 }).run();
  }

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      aria-disabled={disabled || undefined}
      className="flex items-center gap-0.5 rounded-lg border border-line bg-surface p-1 shadow-sm"
    >
      <label className="relative flex shrink-0 items-center">
        <span className="sr-only">Text style</span>
        <select
          value={state.block}
          disabled={disabled}
          onChange={(e) => setBlock(e.target.value as BlockStyle)}
          title={`Text style (${mod}${alt}0 text, ${mod}${alt}1–3 headings)`}
          className="h-8 cursor-pointer appearance-none rounded-md bg-transparent py-0 pl-2.5 pr-7 text-sm font-medium text-ink outline-none hover:bg-canvas focus-visible:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
        >
          {state.block === "other" && (
            <option value="other" disabled hidden>
              Style
            </option>
          )}
          {BLOCK_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-2 text-ink-faint">
          <ChevronDownIcon />
        </span>
      </label>

      <Divider />

      <ToolButton
        label="Bold"
        shortcut={`${mod}B`}
        active={state.bold}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <BoldIcon />
      </ToolButton>
      <ToolButton
        label="Italic"
        shortcut={`${mod}I`}
        active={state.italic}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <ItalicIcon />
      </ToolButton>
      <ToolButton
        label="Underline"
        shortcut={`${mod}U`}
        active={state.underline}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <UnderlineIcon />
      </ToolButton>

      <Divider />

      <ToolButton
        label="Bulleted list"
        shortcut={`${mod}${shift}8`}
        active={state.bulletList}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <BulletListIcon />
      </ToolButton>
      <ToolButton
        label="Numbered list"
        shortcut={`${mod}${shift}7`}
        active={state.orderedList}
        disabled={disabled}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <OrderedListIcon />
      </ToolButton>

      <Divider />

      <ToolButton
        label="Undo"
        shortcut={`${mod}Z`}
        disabled={disabled || !state.canUndo}
        onClick={() => editor.chain().focus().undo().run()}
      >
        <UndoIcon />
      </ToolButton>
      <ToolButton
        label="Redo"
        shortcut={`${mod}${shift}Z`}
        disabled={disabled || !state.canRedo}
        onClick={() => editor.chain().focus().redo().run()}
      >
        <RedoIcon />
      </ToolButton>
    </div>
  );
}

function Divider() {
  return <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-line" />;
}

function ToolButton({
  label,
  shortcut,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  shortcut: string;
  /** Toggle buttons pass a boolean; plain actions (undo/redo) leave it undefined. */
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      aria-keyshortcuts={shortcut
        .replace("⌘", "Meta+")
        .replace("Ctrl+", "Control+")
        .replace("⇧", "Shift+")
        .replace("⌥", "Alt+")}
      title={`${label} (${shortcut})`}
      disabled={disabled}
      // Keep the editor's selection and focus while clicking.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`inline-flex size-8 shrink-0 items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
        active
          ? "bg-accent-soft text-accent"
          : "text-ink-muted hover:bg-canvas hover:text-ink disabled:hover:bg-transparent disabled:hover:text-ink-muted"
      }`}
    >
      {children}
    </button>
  );
}

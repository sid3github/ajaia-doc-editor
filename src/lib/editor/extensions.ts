import StarterKit from "@tiptap/starter-kit";

/**
 * The single editor schema. Used by the editor (browser) AND by file import
 * (generateJSON), so imported content can only contain nodes the editor
 * supports: anything else (scripts, images, tables) is dropped on import.
 * StarterKit v3 already includes Bold, Italic, Underline, Link, Heading,
 * BulletList, OrderedList, Blockquote, CodeBlock, HorizontalRule, History.
 */
export const editorExtensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: "noopener noreferrer nofollow" } },
  }),
];

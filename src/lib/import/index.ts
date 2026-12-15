/**
 * File import: .txt, .md and .docx become a new editable document.
 *
 * Everything runs in the browser (and in vitest with jsdom): the file is never
 * uploaded or stored. We convert it to HTML, then to TipTap JSON with
 * `generateJSON(html, editorExtensions)`. That last step is also our
 * sanitisation: ProseMirror's schema-driven parser keeps only nodes and marks
 * the editor supports, so scripts, iframes, images, tables, inline styles and
 * event-handler attributes are dropped. Parsing happens in an inert
 * DOMParser document, so nothing in the file runs or loads while we convert it.
 * The server validates the resulting JSON again before saving.
 */
import { generateJSON } from "@tiptap/core";
import { Marked, type Tokens } from "marked";
import { editorExtensions } from "@/lib/editor/extensions";
import { toPlainDoc, type DocContent } from "@/lib/types";
import { CONTENT_MAX_BYTES, TITLE_MAX, UPLOAD_MAX_BYTES } from "@/lib/validation";

/** An import failure whose message is safe to show to the user. */
export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportError";
  }
}

export type FileKind = "txt" | "md" | "docx";

const EXTENSION_KINDS: Record<string, FileKind> = {
  txt: "txt",
  md: "md",
  markdown: "md",
  docx: "docx",
};

/** The kind of file, from its name (case-insensitive), or null if unsupported. */
export function fileKind(name: string): FileKind | null {
  const match = /\.([a-z0-9]+)$/i.exec(name.trim());
  if (!match) return null;
  return EXTENSION_KINDS[match[1].toLowerCase()] ?? null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normaliseNewlines(text: string): string {
  return text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

/**
 * Plain text to HTML. Blocks separated by blank lines become paragraphs;
 * single newlines inside a block become line breaks.
 */
export function textToHtml(text: string): string {
  return normaliseNewlines(text)
    .split(/\n[ \t]*\n/)
    .map((block) => block.replace(/^\n+|\n+$/g, ""))
    .filter((block) => block.trim() !== "")
    .map((block) => `<p>${block.split("\n").map(escapeHtml).join("<br>")}</p>`)
    .join("");
}

/** The editor supports headings 1–3, so deeper headings become level 3. */
function clampHeadingLevel(depth: number): number {
  return Math.min(Math.max(depth, 1), 3);
}

function clampHeadingTags(html: string): string {
  return html.replace(/<(\/?)h[4-6](?=[\s>])/gi, "<$1h3");
}

const markdown = new Marked({
  gfm: true,
  breaks: false,
  async: false,
  renderer: {
    heading({ tokens, depth }: Tokens.Heading) {
      const level = clampHeadingLevel(depth);
      return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
    },
  },
});

/** Markdown (GFM) to HTML, synchronously. Headings 4–6 become level 3. */
export function markdownToHtml(md: string): string {
  return markdown.parse(normaliseNewlines(md), { async: false });
}

// Word styles that mammoth doesn't map by default. Headings 4–6 are capped at
// h3 because the editor supports three levels.
const DOCX_STYLE_MAP = [
  "p[style-name='Title'] => h1:fresh",
  "p[style-name='Subtitle'] => h2:fresh",
  "p[style-name='Heading 4'] => h3:fresh",
  "p[style-name='Heading 5'] => h3:fresh",
  "p[style-name='Heading 6'] => h3:fresh",
  "p[style-name='Quote'] => blockquote > p:fresh",
  "p[style-name='Intense Quote'] => blockquote > p:fresh",
];

/**
 * .docx to HTML with mammoth. Throws ImportError if the file can't be read.
 * mammoth is loaded on demand so it stays out of the main bundle; we use its
 * browser build, which has no Node dependencies.
 */
export async function docxToHtml(buf: ArrayBuffer): Promise<string> {
  const mod = await import("mammoth/mammoth.browser.js");
  const mammoth = mod.default ?? mod;
  // Copy into an ArrayBuffer of this realm: JSZip (inside mammoth) checks
  // `instanceof ArrayBuffer`, which fails for buffers made in another realm
  // (e.g. Node's fs in jsdom tests).
  const arrayBuffer = new Uint8Array(buf).slice().buffer;
  try {
    const result = await mammoth.convertToHtml(
      { arrayBuffer },
      {
        styleMap: DOCX_STYLE_MAP,
        // The editor has no images; skip reading them instead of inlining
        // large base64 data URIs that would be dropped anyway.
        convertImage: mammoth.images.imgElement(() => Promise.resolve({ src: "" })),
      },
    );
    return clampHeadingTags(result.value);
  } catch {
    throw new ImportError("Couldn't read this .docx file.");
  }
}

/**
 * HTML to editor JSON using the editor's own schema (see the note at the top
 * of this file: unsupported content is dropped here). Always returns at least
 * one paragraph. Needs a DOM (`window.DOMParser`): browser or jsdom.
 */
export function htmlToDoc(html: string): DocContent {
  const json = toPlainDoc(generateJSON(clampHeadingTags(html), editorExtensions));
  const content = Array.isArray(json.content) ? json.content : [];
  return { type: "doc", content: content.length > 0 ? content : [{ type: "paragraph" }] };
}

function cleanTitle(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, TITLE_MAX).trim();
}

/** "q3_planning-notes.md" → "q3 planning notes". */
export function titleFromFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const withoutExt = base.replace(/\.[^.]*$/, "");
  const title = cleanTitle(withoutExt.replace(/[_-]+/g, " "));
  // "project-brief.docx" → "Project brief"
  return title ? title.charAt(0).toUpperCase() + title.slice(1) : "Imported document";
}

/** All text in a TipTap JSON tree (used to detect files with nothing to import). */
function nodeText(node: Record<string, unknown>): string {
  if (typeof node.text === "string") return node.text;
  const children = Array.isArray(node.content) ? (node.content as Record<string, unknown>[]) : [];
  return children.map(nodeText).join(" ");
}

function readAsText(file: Blob): Promise<string> {
  if (typeof file.text === "function") return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

function readAsArrayBuffer(file: Blob): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === "function") return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Validates and converts a chosen file into a document title and content.
 * Throws ImportError (user-readable message) for unsupported, too large,
 * empty or unreadable files.
 */
export async function fileToDoc(file: File): Promise<{ title: string; content: DocContent }> {
  const kind = fileKind(file.name);
  if (!kind) throw new ImportError("Unsupported file type. Use .txt, .md or .docx.");
  if (file.size > UPLOAD_MAX_BYTES) throw new ImportError("File is larger than 2 MB.");
  if (file.size === 0) throw new ImportError("This file is empty.");

  let html: string;
  if (kind === "docx") {
    html = await docxToHtml(await readAsArrayBuffer(file));
  } else {
    let text: string;
    try {
      text = await readAsText(file);
    } catch {
      throw new ImportError("Couldn't read this file.");
    }
    if (text.replace(/^\uFEFF/, "").trim() === "") throw new ImportError("This file is empty.");
    html = kind === "md" ? markdownToHtml(text) : textToHtml(text);
  }

  const content = htmlToDoc(html);
  if (nodeText(content as Record<string, unknown>).trim() === "") {
    throw new ImportError(
      kind === "docx" ? "This file has no text to import." : "This file is empty.",
    );
  }
  if (JSON.stringify(content).length > CONTENT_MAX_BYTES) {
    throw new ImportError("This file is too large to import (over 1 MB once converted).");
  }

  // The title always comes from the file name: predictable, and a leading
  // "# Heading" stays in the body where the author put it.
  return { title: titleFromFilename(file.name), content };
}

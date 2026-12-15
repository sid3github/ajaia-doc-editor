/**
 * Server-side check that a document only contains what the editor supports.
 *
 * Plain TypeScript on purpose: TipTap's packages are client modules in the
 * Next.js server build, so building a ProseMirror schema there fails. This
 * allowlist mirrors `editorExtensions` (StarterKit, headings 1–3) and is
 * covered by tests/unit/schema-check.test.ts.
 */

type Json = Record<string, unknown>;

const BLOCKS = ["paragraph", "heading", "bulletList", "orderedList", "blockquote", "codeBlock", "horizontalRule"] as const;

const CHILDREN: Record<string, readonly string[] | "inline"> = {
  doc: BLOCKS,
  paragraph: "inline",
  heading: "inline",
  codeBlock: ["text"],
  blockquote: BLOCKS,
  bulletList: ["listItem"],
  orderedList: ["listItem"],
  listItem: BLOCKS,
  horizontalRule: [],
};
const INLINE_NODES = new Set(["text", "hardBreak"]);
const MARKS = new Set(["bold", "italic", "underline", "strike", "code", "link"]);
const SAFE_LINK = /^(https?:|mailto:|#|\/)/i;
const MAX_DEPTH = 40;

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

function checkMarks(marks: unknown): boolean {
  if (marks === undefined) return true;
  if (!Array.isArray(marks)) return false;
  return marks.every((m) => {
    if (!isObject(m) || typeof m.type !== "string" || !MARKS.has(m.type)) return false;
    if (m.type === "link") {
      const href = isObject(m.attrs) ? m.attrs.href : undefined;
      return typeof href === "string" && SAFE_LINK.test(href.trim());
    }
    return true;
  });
}

function checkAttrs(node: Json): boolean {
  const attrs = node.attrs;
  if (attrs !== undefined && !isObject(attrs)) return false;
  if (node.type === "heading") {
    const level = isObject(attrs) ? attrs.level : undefined;
    return level === 1 || level === 2 || level === 3;
  }
  if (node.type === "orderedList" && isObject(attrs) && attrs.start !== undefined) {
    return Number.isInteger(attrs.start) && (attrs.start as number) >= 0;
  }
  return true;
}

let lastReason = "";
const fail = (reason: string) => {
  lastReason = reason;
  return false;
};

function checkNode(node: unknown, allowed: readonly string[] | "inline", depth: number): boolean {
  if (depth > MAX_DEPTH || !isObject(node) || typeof node.type !== "string") return fail("malformed node");
  const result = checkNodeInner(node, node.type, allowed, depth);
  if (!result && !lastReason) lastReason = `${node.type} not allowed in ${allowed === "inline" ? "inline content" : "this position"}`;
  return result;
}

function checkNodeInner(node: Json, type: string, allowed: readonly string[] | "inline", depth: number): boolean {

  if (allowed === "inline") {
    if (!INLINE_NODES.has(type)) return false;
    if (type === "text") return typeof node.text === "string" && node.text.length > 0 && checkMarks(node.marks);
    return node.content === undefined;
  }
  if (!allowed.includes(type)) return false;
  if (type === "text") return typeof node.text === "string" && node.text.length > 0 && node.marks === undefined;
  if (!checkAttrs(node) || node.marks !== undefined) return false;

  const childRule = CHILDREN[type];
  if (childRule === undefined) return false;
  if (node.content === undefined) return true;
  if (!Array.isArray(node.content)) return false;
  return node.content.every((child) => checkNode(child, childRule, depth + 1));
}

/** True when `content` is a document the editor can open and render safely. */
export function isValidEditorDoc(content: unknown): boolean {
  lastReason = "";
  if (!isObject(content) || content.type !== "doc") return false;
  if (content.content === undefined) return true;
  if (!Array.isArray(content.content)) return false;
  return content.content.every((child) => checkNode(child, CHILDREN.doc, 1));
}

/** Why the last isValidEditorDoc call failed (node types only, no user text). For server logs. */
export function lastRejectionReason(): string {
  return lastReason || "unknown";
}

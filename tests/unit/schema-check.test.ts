import { describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import { editorExtensions } from "@/lib/editor/extensions";
import { isValidEditorDoc } from "@/lib/import/schema-check";
import { htmlToDoc, markdownToHtml } from "@/lib/import";

const p = (...content: unknown[]) => ({ type: "paragraph", content });
const t = (text: string, marks?: unknown[]) => (marks ? { type: "text", text, marks } : { type: "text", text });
const doc = (...content: unknown[]) => ({ type: "doc", content });

/** What the real editor produces, so the allowlist stays in sync with the editor. */
function editorJson(html: string) {
  const editor = new Editor({ extensions: editorExtensions, content: html });
  const json = editor.getJSON();
  editor.destroy();
  return json;
}

describe("isValidEditorDoc (server-side allowlist)", () => {
  it("accepts everything the editor toolbar can produce", () => {
    const json = editorJson(
      "<h1>Title</h1><h2>Sub</h2><h3>Small</h3>" +
        "<p><strong>b</strong> <em>i</em> <u>u</u> <s>s</s> <code>c</code> <a href='https://x.dev'>link</a><br>next</p>" +
        "<ul><li><p>one</p><ul><li><p>nested</p></li></ul></li></ul>" +
        "<ol start='3'><li><p>three</p></li></ol>" +
        "<blockquote><p>quote</p></blockquote><pre><code>code()</code></pre><hr><p></p>",
    );
    expect(isValidEditorDoc(json)).toBe(true);
  });

  it("accepts imported markdown", () => {
    expect(isValidEditorDoc(htmlToDoc(markdownToHtml("# A\n\n- x\n- y\n\n1. one\n2. two\n\n**bold** _it_")))).toBe(true);
  });

  it("accepts an empty document", () => {
    expect(isValidEditorDoc({ type: "doc", content: [{ type: "paragraph" }] })).toBe(true);
    expect(isValidEditorDoc({ type: "doc" })).toBe(true);
  });

  it("rejects unknown node and mark types", () => {
    expect(isValidEditorDoc(doc({ type: "image", attrs: { src: "x.png" } }))).toBe(false);
    expect(isValidEditorDoc(doc({ type: "table", content: [] }))).toBe(false);
    expect(isValidEditorDoc(doc(p(t("x", [{ type: "highlight" }]))))).toBe(false);
  });

  it("rejects unsafe links", () => {
    expect(isValidEditorDoc(doc(p(t("x", [{ type: "link", attrs: { href: "javascript:alert(1)" } }]))))).toBe(false);
    expect(isValidEditorDoc(doc(p(t("x", [{ type: "link", attrs: { href: "https://ok.dev" } }]))))).toBe(true);
  });

  it("rejects bad structure and attributes", () => {
    expect(isValidEditorDoc({ type: "paragraph" })).toBe(false);
    expect(isValidEditorDoc(doc(t("bare text at top level")))).toBe(false);
    expect(isValidEditorDoc(doc({ type: "heading", attrs: { level: 5 }, content: [t("h")] }))).toBe(false);
    expect(isValidEditorDoc(doc({ type: "bulletList", content: [p(t("not in a listItem"))] }))).toBe(false);
    expect(isValidEditorDoc(doc(p({ type: "text", text: "" })))).toBe(false);
  });
});

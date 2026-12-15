import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  docxToHtml,
  fileKind,
  fileToDoc,
  htmlToDoc,
  markdownToHtml,
  textToHtml,
  titleFromFilename,
} from "@/lib/import";
import type { DocContent } from "@/lib/types";
import { UPLOAD_MAX_BYTES, docContentSchema } from "@/lib/validation";

type PMNode = { type: string; text?: string; marks?: Array<{ type: string }>; content?: PMNode[] };

/** Flattens a TipTap JSON tree so tests can ask "is there a heading / a bold mark / this text?". */
function inspect(doc: DocContent) {
  const nodeTypes = new Set<string>();
  const markTypes = new Set<string>();
  const markedText: Array<{ text: string; marks: string[] }> = [];
  let text = "";
  const walk = (node: PMNode) => {
    nodeTypes.add(node.type);
    if (node.type === "text" && node.text) {
      text += node.text;
      const marks = (node.marks ?? []).map((m) => m.type);
      marks.forEach((m) => markTypes.add(m));
      if (marks.length) markedText.push({ text: node.text, marks });
    } else {
      text += " ";
    }
    node.content?.forEach(walk);
  };
  walk(doc as PMNode);
  return { nodeTypes, markTypes, markedText, text: text.replace(/\s+/g, " ").trim() };
}

describe("fileKind", () => {
  it.each([
    ["notes.txt", "txt"],
    ["README.md", "md"],
    ["guide.markdown", "md"],
    ["brief.docx", "docx"],
    ["SHOUTING.TXT", "txt"],
    ["Plan.Md", "md"],
    ["Report.DOCX", "docx"],
    ["archive.v2.final.docx", "docx"],
  ])("%s -> %s", (name, kind) => {
    expect(fileKind(name)).toBe(kind);
  });

  it.each(["photo.png", "slides.pdf", "legacy.doc", "noextension", "notes.txt.exe", ""])(
    "%j is unsupported",
    (name) => {
      expect(fileKind(name)).toBeNull();
    },
  );
});

describe("titleFromFilename", () => {
  it("drops the extension and turns underscores and dashes into spaces", () => {
    expect(titleFromFilename("Q3_project-plan.md")).toBe("Q3 project plan");
  });

  it("keeps a plain name as is (minus extension)", () => {
    expect(titleFromFilename("Meeting notes.docx")).toBe("Meeting notes");
  });
});

describe("textToHtml", () => {
  it("escapes HTML so pasted markup can't run", () => {
    const html = textToHtml('Hi <script>alert("x")</script> & bye');
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&amp;");
  });

  it("turns blank-line separated blocks into separate paragraphs", () => {
    const html = textToHtml("First paragraph.\n\nSecond paragraph.\r\n\r\nThird.");
    expect(html.match(/<p>/g)).toHaveLength(3);
    const doc = inspect(htmlToDoc(html));
    expect(doc.text).toBe("First paragraph. Second paragraph. Third.");
  });

  it("round-trips escaped markup as literal text, not as elements", () => {
    const doc = htmlToDoc(textToHtml("<b>not bold</b>"));
    const { text, markTypes } = inspect(doc);
    expect(text).toBe("<b>not bold</b>");
    expect(markTypes.has("bold")).toBe(false);
  });
});

describe("markdownToHtml + htmlToDoc", () => {
  const sample = [
    "# Project brief",
    "",
    "Some **bold words** and *italic words*.",
    "",
    "## Goals",
    "",
    "- Ship the editor",
    "- Share documents",
    "",
    "1. Draft",
    "2. Review",
  ].join("\n");

  it("produces the editor's own node and mark types", () => {
    const doc = htmlToDoc(markdownToHtml(sample));
    const { nodeTypes, markedText } = inspect(doc);

    expect(doc.type).toBe("doc");
    for (const type of ["heading", "paragraph", "bulletList", "orderedList", "listItem"]) {
      expect(nodeTypes, `expected a ${type} node`).toContain(type);
    }
    expect(markedText).toContainEqual({ text: "bold words", marks: ["bold"] });
    expect(markedText).toContainEqual({ text: "italic words", marks: ["italic"] });
  });

  it("keeps heading levels", () => {
    const blocks = (htmlToDoc(markdownToHtml(sample)).content ?? []) as Array<PMNode & { attrs?: { level?: number } }>;
    const levels = blocks.filter((n) => n.type === "heading").map((h) => h.attrs?.level);
    expect(levels).toEqual([1, 2]);
  });

  it("output passes the same validation the save action uses", () => {
    expect(docContentSchema.safeParse(htmlToDoc(markdownToHtml(sample))).success).toBe(true);
  });
});

describe("htmlToDoc", () => {
  it("drops unsupported HTML (script, img, table wrapper) but keeps the readable text", () => {
    const doc = htmlToDoc(
      '<p>Hello</p><script>alert("pwned")</script><img src="x.png" onerror="alert(1)">' +
        "<table><tr><td>Cell text</td></tr></table>",
    );
    const { nodeTypes, text } = inspect(doc);

    expect(text).toContain("Hello");
    expect(text).toContain("Cell text");
    expect(text).not.toContain("pwned");
    for (const type of ["image", "table", "tableRow", "tableCell"]) {
      expect(nodeTypes).not.toContain(type);
    }
    expect(JSON.stringify(doc)).not.toMatch(/onerror|x\.png/);
  });
});

describe("fileToDoc", () => {
  it("converts a markdown file into a titled document", async () => {
    const file = new File(["# Hello\n\nWorld with **bold**."], "Team_weekly-notes.md", { type: "text/markdown" });
    const result = await fileToDoc(file);

    expect(result.title).toBe("Team weekly notes");
    const { nodeTypes, markTypes, text } = inspect(result.content);
    expect(nodeTypes).toContain("heading");
    expect(markTypes).toContain("bold");
    expect(text).toContain("World with bold.");
  });

  it("converts a plain text file without interpreting markdown", async () => {
    const result = await fileToDoc(new File(["# not a heading\n\nsecond"], "plain.txt", { type: "text/plain" }));
    const { nodeTypes, text } = inspect(result.content);
    expect(nodeTypes).not.toContain("heading");
    expect(text).toBe("# not a heading second");
  });

  it("rejects an unsupported file type with a readable message", async () => {
    await expect(fileToDoc(new File(["%PDF-1.7"], "slides.pdf"))).rejects.toThrow(/\.txt|\.md|\.docx|support/i);
  });

  it("rejects a file over the 2 MB limit with a readable message", async () => {
    const big = new File([new Uint8Array(UPLOAD_MAX_BYTES + 1).fill(97)], "huge.txt", { type: "text/plain" });
    await expect(fileToDoc(big)).rejects.toThrow(/2\s?MB|too (large|big)/i);
  });

  it("rejects an empty file with a readable message", async () => {
    await expect(fileToDoc(new File([""], "empty.txt", { type: "text/plain" }))).rejects.toThrow(/empty/i);
  });
});

// Vitest runs from the project root. (jsdom replaces the global URL, so avoid import.meta.url here.)
const SAMPLE_DOCX = resolve(process.cwd(), "samples/project-brief.docx");

describe.skipIf(!existsSync(SAMPLE_DOCX))("docx import (samples/project-brief.docx)", () => {
  // Copy into this realm's Uint8Array: a Node Buffer's ArrayBuffer is not `instanceof`
  // the jsdom environment's ArrayBuffer, and JSZip (inside mammoth) checks that.
  // In the browser, File.arrayBuffer() already returns a same-realm buffer.
  const bytes = () => new Uint8Array(readFileSync(SAMPLE_DOCX));

  it("docxToHtml converts a real Word file, keeping its text and inline formatting", async () => {
    const html = await docxToHtml(bytes().buffer);
    const doc = htmlToDoc(html);
    const { nodeTypes, markTypes, text } = inspect(doc);

    expect(text).toContain("Project brief");
    expect(nodeTypes).toContain("paragraph");
    expect(markTypes).toContain("bold");
    expect(markTypes).toContain("italic");
    expect(docContentSchema.safeParse(doc).success).toBe(true);
  });

  it("fileToDoc imports a .docx File end to end", async () => {
    const file = new File([bytes()], "project-brief.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const result = await fileToDoc(file);
    expect(result.title).toBe("Project brief");
    expect(inspect(result.content).text).toContain("Project brief");
  });

  it("rejects a file that only pretends to be a .docx", async () => {
    await expect(fileToDoc(new File(["not a zip"], "fake.docx"))).rejects.toThrow(/\.docx/i);
  });
});

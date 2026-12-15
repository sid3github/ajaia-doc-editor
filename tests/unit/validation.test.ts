import { describe, expect, it } from "vitest";
import {
  CONTENT_MAX_BYTES,
  TITLE_MAX,
  docContentSchema,
  emailSchema,
  firstError,
  shareRoleSchema,
  titleSchema,
} from "@/lib/validation";

describe("titleSchema", () => {
  it("trims surrounding whitespace", () => {
    expect(titleSchema.parse("  Quarterly plan  ")).toBe("Quarterly plan");
  });

  it.each(["", "   ", "\n\t "])("rejects an empty or whitespace-only title (%j)", (value) => {
    const result = titleSchema.safeParse(value);
    expect(result.success).toBe(false);
    if (!result.success) expect(firstError(result.error)).toBe("Title can't be empty.");
  });

  it("accepts a title of exactly the maximum length", () => {
    expect(titleSchema.safeParse("a".repeat(TITLE_MAX)).success).toBe(true);
  });

  it("rejects a title longer than the maximum", () => {
    const result = titleSchema.safeParse("a".repeat(TITLE_MAX + 1));
    expect(result.success).toBe(false);
    if (!result.success) expect(firstError(result.error)).toMatch(/200 characters or fewer/);
  });

  it("measures the length after trimming", () => {
    expect(titleSchema.safeParse(`  ${"a".repeat(TITLE_MAX)}  `).success).toBe(true);
  });
});

describe("emailSchema", () => {
  it("trims and lowercases", () => {
    expect(emailSchema.parse("  Ben+Clerk_Test@Example.COM ")).toBe("ben+clerk_test@example.com");
  });

  it.each(["", "ben", "ben@", "@example.com", "ben example.com", "ben@@example.com"])(
    "rejects %j with a readable message",
    (value) => {
      const result = emailSchema.safeParse(value);
      expect(result.success).toBe(false);
      if (!result.success) expect(firstError(result.error)).toBe("Enter a valid email address.");
    },
  );
});

describe("shareRoleSchema", () => {
  it.each(["editor", "viewer"])("accepts %s", (role) => {
    expect(shareRoleSchema.parse(role)).toBe(role);
  });

  it.each(["owner", "admin", "", "Editor"])("rejects %j (owner can't be granted via sharing)", (role) => {
    expect(shareRoleSchema.safeParse(role).success).toBe(false);
  });
});

describe("docContentSchema", () => {
  const tiptapDoc = {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Plan" }] },
      {
        type: "paragraph",
        content: [{ type: "text", text: "Ship it", marks: [{ type: "bold" }] }],
      },
      {
        type: "bulletList",
        content: [
          { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }] },
        ],
      },
    ],
  };

  it("accepts a TipTap document", () => {
    expect(docContentSchema.safeParse(tiptapDoc).success).toBe(true);
  });

  it("accepts a document with no content array (empty doc)", () => {
    expect(docContentSchema.safeParse({ type: "doc" }).success).toBe(true);
  });

  it.each([
    ["a wrong root type", { type: "paragraph", content: [] }],
    ["a missing type", { content: [] }],
    ["content that is not an array", { type: "doc", content: "hello" }],
    ["content items that are not objects", { type: "doc", content: ["hello"] }],
    ["a plain string", "hello"],
    ["null", null],
  ])("rejects %s", (_label, value) => {
    expect(docContentSchema.safeParse(value).success).toBe(false);
  });

  it("rejects content larger than about 1 MB with a readable message", () => {
    const big = {
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(CONTENT_MAX_BYTES) }] }],
    };
    const result = docContentSchema.safeParse(big);
    expect(result.success).toBe(false);
    if (!result.success) expect(firstError(result.error)).toMatch(/too large/i);
  });

  it("accepts content just under the size limit", () => {
    const wrapperSize = JSON.stringify({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "" }] }],
    }).length;
    const doc = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "x".repeat(CONTENT_MAX_BYTES - wrapperSize) }] },
      ],
    };
    expect(JSON.stringify(doc).length).toBe(CONTENT_MAX_BYTES);
    expect(docContentSchema.safeParse(doc).success).toBe(true);
  });
});

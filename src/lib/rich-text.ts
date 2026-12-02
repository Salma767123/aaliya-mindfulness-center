/**
 * The article document.
 *
 * Articles are written in the admin panel's editor, which keeps them as a tree of
 * nodes (the Tiptap / ProseMirror JSON format). This module is the one place that
 * knows that format:
 *
 * - `cleanDoc` keeps only the node types, marks and attributes the site renders,
 *   and only safe link and image addresses. The server runs it before saving, so
 *   nothing else can reach the page however the document was produced.
 * - `docToBlocks` turns a document into the blocks the article page renders.
 * - `blocksToDoc` goes the other way, for articles that began as blocks.
 *
 * It has no server or browser dependencies, so both sides use it.
 */
import type { ArticleBlock, ImageAsset, Inline, TextAlign } from "@/types/content";

export type RichMark = { type: string; attrs?: Record<string, unknown> };
export type RichNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
  marks?: RichMark[];
  text?: string;
};
export type RichDoc = { type: "doc"; content: RichNode[] };

export const EMPTY_DOC: RichDoc = { type: "doc", content: [{ type: "paragraph" }] };

const WORDS_PER_MINUTE = 200;
const MAX_DEPTH = 8;
const MAX_NODES = 5000;

/* ------------------------------------------------------------------ addresses */

/** A link a reader may follow: http(s), mail, phone, or a path on this site. */
export function safeHref(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const href = value.trim();
  if (!href || href.length > 2048) return null;
  if (href.startsWith("/") && !href.startsWith("//")) return href;
  if (href.startsWith("#")) return href;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(href)) return href;
  return null;
}

/** A picture address: a path on this site or an https address. */
export function safeImageSrc(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const src = value.trim();
  if (!src || src.length > 2048) return null;
  if (src.startsWith("/") && !src.startsWith("//")) return src;
  if (/^https:\/\//i.test(src)) return src;
  return null;
}

function align(value: unknown): TextAlign | undefined {
  return value === "center" || value === "right" ? value : undefined;
}

function dimension(value: unknown): number | undefined {
  const number = typeof value === "string" ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) && number > 0 && number < 20000 ? Math.round(number) : undefined;
}

/* ------------------------------------------------------------------ cleaning */

const MARKS = new Set(["bold", "italic", "underline", "link"]);

function cleanMarks(marks: RichMark[] | undefined): RichMark[] | undefined {
  if (!Array.isArray(marks)) return undefined;
  const kept: RichMark[] = [];
  for (const mark of marks) {
    if (!mark || !MARKS.has(mark.type) || kept.some((item) => item.type === mark.type)) continue;
    if (mark.type === "link") {
      const href = safeHref(mark.attrs?.href);
      if (href) kept.push({ type: "link", attrs: { href } });
    } else {
      kept.push({ type: mark.type });
    }
  }
  return kept.length ? kept : undefined;
}

function cleanInline(nodes: RichNode[] | undefined): RichNode[] | undefined {
  if (!Array.isArray(nodes)) return undefined;
  const kept: RichNode[] = [];
  for (const node of nodes) {
    if (!node || typeof node !== "object") continue;
    if (node.type === "text" && typeof node.text === "string" && node.text.length) {
      const marks = cleanMarks(node.marks);
      kept.push(marks ? { type: "text", text: node.text, marks } : { type: "text", text: node.text });
    } else if (node.type === "hardBreak") {
      kept.push({ type: "hardBreak" });
    }
  }
  return kept.length ? kept : undefined;
}

function withContent(node: RichNode, content: RichNode[] | undefined): RichNode {
  return content ? { ...node, content } : node;
}

function cleanBlocks(nodes: RichNode[] | undefined, depth: number, budget: { left: number }): RichNode[] {
  if (!Array.isArray(nodes) || depth > MAX_DEPTH) return [];
  const kept: RichNode[] = [];
  for (const node of nodes) {
    if (!node || typeof node !== "object" || budget.left-- <= 0) continue;
    switch (node.type) {
      case "paragraph": {
        const textAlign = align(node.attrs?.textAlign);
        kept.push(withContent(textAlign ? { type: "paragraph", attrs: { textAlign } } : { type: "paragraph" }, cleanInline(node.content)));
        break;
      }
      case "heading": {
        const level = node.attrs?.level === 3 ? 3 : 2;
        const textAlign = align(node.attrs?.textAlign);
        const content = cleanInline(node.content);
        if (content) kept.push({ type: "heading", attrs: textAlign ? { level, textAlign } : { level }, content });
        break;
      }
      case "blockquote": {
        const content = cleanBlocks(node.content, depth + 1, budget).filter((child) => child.type === "paragraph");
        if (content.length) kept.push({ type: "blockquote", content });
        break;
      }
      case "bulletList":
      case "orderedList": {
        const items: RichNode[] = [];
        for (const item of node.content ?? []) {
          if (item?.type !== "listItem") continue;
          const content = cleanBlocks(item.content, depth + 1, budget).filter((child) => child.type === "paragraph");
          if (content.length) items.push({ type: "listItem", content });
        }
        if (items.length) kept.push({ type: node.type, content: items });
        break;
      }
      case "image": {
        const src = safeImageSrc(node.attrs?.src);
        if (!src) break;
        const attrs: Record<string, unknown> = { src, alt: typeof node.attrs?.alt === "string" ? node.attrs.alt.slice(0, 300) : "" };
        const width = dimension(node.attrs?.width);
        const height = dimension(node.attrs?.height);
        if (width && height) Object.assign(attrs, { width, height });
        if (typeof node.attrs?.title === "string" && node.attrs.title.trim()) attrs.title = node.attrs.title.trim().slice(0, 300);
        kept.push({ type: "image", attrs });
        break;
      }
      default:
        break;
    }
  }
  return kept;
}

/** Keeps only what the site renders. Anything unknown is dropped, not passed through. */
export function cleanDoc(input: unknown): RichDoc {
  const source = input as RichNode | null;
  if (!source || typeof source !== "object" || source.type !== "doc") return EMPTY_DOC;
  const content = cleanBlocks(source.content, 0, { left: MAX_NODES });
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

/* ------------------------------------------------------------------ reading */

function inlinesOf(nodes: RichNode[] | undefined): Inline[] {
  const inlines: Inline[] = [];
  for (const node of nodes ?? []) {
    if (node.type === "hardBreak") {
      inlines.push({ text: "\n" });
      continue;
    }
    if (node.type !== "text" || !node.text) continue;
    const inline: Inline = { text: node.text };
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold") inline.bold = true;
      else if (mark.type === "italic") inline.italic = true;
      else if (mark.type === "underline") inline.underline = true;
      else if (mark.type === "link") {
        const href = safeHref(mark.attrs?.href);
        if (href) inline.href = href;
      }
    }
    inlines.push(inline);
  }
  return inlines;
}

const plain = (inlines: Inline[]) => inlines.map((inline) => inline.text).join("");
const isRich = (inlines: Inline[]) => inlines.some((inline) => inline.bold || inline.italic || inline.underline || inline.href || inline.text === "\n");

/** The blocks the article page renders, in order. */
export function docToBlocks(doc: RichDoc | null | undefined): ArticleBlock[] {
  const blocks: ArticleBlock[] = [];
  for (const node of cleanDoc(doc).content) {
    switch (node.type) {
      case "paragraph": {
        const inlines = inlinesOf(node.content);
        const text = plain(inlines);
        if (!text.trim()) break;
        const textAlign = align(node.attrs?.textAlign);
        blocks.push({ type: "p", text, ...(isRich(inlines) ? { inlines } : {}), ...(textAlign ? { align: textAlign } : {}) });
        break;
      }
      case "heading": {
        const inlines = inlinesOf(node.content);
        const text = plain(inlines);
        if (!text.trim()) break;
        const textAlign = align(node.attrs?.textAlign);
        blocks.push({ type: node.attrs?.level === 3 ? "h3" : "h2", text, ...(textAlign ? { align: textAlign } : {}) });
        break;
      }
      case "blockquote": {
        const inlines = (node.content ?? []).flatMap((child, index) => [
          ...(index ? [{ text: "\n" } as Inline] : []),
          ...inlinesOf(child.content),
        ]);
        const text = plain(inlines);
        if (text.trim()) blocks.push({ type: "quote", text, ...(isRich(inlines) ? { inlines } : {}) });
        break;
      }
      case "bulletList":
      case "orderedList": {
        const rich = (node.content ?? []).map((item) => (item.content ?? []).flatMap((child) => inlinesOf(child.content)));
        const items = rich.map(plain).filter((text) => text.trim());
        if (!items.length) break;
        blocks.push({
          type: "list",
          items,
          ...(node.type === "orderedList" ? { ordered: true } : {}),
          ...(rich.some(isRich) ? { rich: rich.filter((inlines) => plain(inlines).trim()) } : {}),
        });
        break;
      }
      case "image": {
        const src = safeImageSrc(node.attrs?.src);
        if (!src) break;
        const image: ImageAsset = {
          src,
          alt: typeof node.attrs?.alt === "string" ? node.attrs.alt : "",
          width: dimension(node.attrs?.width) ?? 1600,
          height: dimension(node.attrs?.height) ?? 1000,
        };
        const caption = typeof node.attrs?.title === "string" ? node.attrs.title : undefined;
        blocks.push({ type: "image", image, ...(caption ? { caption } : {}) });
        break;
      }
      default:
        break;
    }
  }
  return blocks;
}

/** Plain text of a document, for search, excerpts and reading time. */
export function docText(doc: RichDoc | null | undefined): string {
  return docToBlocks(doc)
    .map((block) => (block.type === "list" ? block.items.join(" ") : block.type === "image" ? "" : block.text))
    .join("\n")
    .trim();
}

export function readingMinutes(doc: RichDoc | null | undefined): number {
  const words = docText(doc).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

/* ------------------------------------------------------------------ writing */

function textNodes(text: string, inlines?: Inline[]): RichNode[] | undefined {
  const source = inlines?.length ? inlines : [{ text }];
  const nodes: RichNode[] = [];
  for (const inline of source) {
    if (inline.text === "\n") {
      nodes.push({ type: "hardBreak" });
      continue;
    }
    if (!inline.text) continue;
    const marks: RichMark[] = [];
    if (inline.bold) marks.push({ type: "bold" });
    if (inline.italic) marks.push({ type: "italic" });
    if (inline.underline) marks.push({ type: "underline" });
    if (inline.href) marks.push({ type: "link", attrs: { href: inline.href } });
    nodes.push(marks.length ? { type: "text", text: inline.text, marks } : { type: "text", text: inline.text });
  }
  return nodes.length ? nodes : undefined;
}

/** A document from blocks, so that content written as blocks opens in the editor. */
export function blocksToDoc(blocks: ArticleBlock[]): RichDoc {
  const content: RichNode[] = [];
  for (const block of blocks) {
    switch (block.type) {
      case "p":
        content.push(withContent(block.align ? { type: "paragraph", attrs: { textAlign: block.align } } : { type: "paragraph" }, textNodes(block.text, block.inlines)));
        break;
      case "h2":
      case "h3":
        content.push(withContent({ type: "heading", attrs: { level: block.type === "h3" ? 3 : 2 } }, textNodes(block.text)));
        break;
      case "quote":
        content.push({ type: "blockquote", content: [withContent({ type: "paragraph" }, textNodes(block.text, block.inlines))] });
        break;
      case "list":
        content.push({
          type: block.ordered ? "orderedList" : "bulletList",
          content: block.items.map((item, index) => ({
            type: "listItem",
            content: [withContent({ type: "paragraph" }, textNodes(item, block.rich?.[index]))],
          })),
        });
        break;
      case "image":
        content.push({
          type: "image",
          attrs: { src: block.image.src, alt: block.image.alt, width: block.image.width, height: block.image.height, ...(block.caption ? { title: block.caption } : {}) },
        });
        break;
      default:
        break;
    }
  }
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

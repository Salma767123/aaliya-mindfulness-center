"use client";

/**
 * The article editor: headings, paragraphs, bold, italic, underline, lists,
 * quotes, links, pictures and alignment, with a toolbar and no HTML to write.
 *
 * It keeps the article as a document tree (JSON). The server cleans that tree
 * before saving (src/lib/rich-text.ts), so what reaches the website is only what
 * these buttons can produce.
 */
import Image from "@tiptap/extension-image";
import TextAlign from "@tiptap/extension-text-align";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useState, type FormEvent } from "react";
import { safeHref, type RichDoc } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icons";
import { MediaPicker } from "./media";
import { Button, Field, Input, Modal } from "./ui";

const CONTENT = [
  "min-h-[22rem] px-5 py-4 text-[1rem] leading-[1.75] text-ink outline-none sm:px-7 sm:py-6",
  "[&_p]:my-[0.85em] [&_p:first-child]:mt-0",
  "[&_h2]:mb-[0.5em] [&_h2]:mt-[1.4em] [&_h2]:font-display [&_h2]:text-[1.5rem] [&_h2]:font-semibold [&_h2]:leading-tight [&_h2]:tracking-[-0.015em]",
  "[&_h3]:mb-[0.4em] [&_h3]:mt-[1.3em] [&_h3]:font-display [&_h3]:text-[1.2rem] [&_h3]:font-semibold [&_h3]:leading-snug",
  "[&_ul]:my-[0.85em] [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-[0.85em] [&_ol]:list-decimal [&_ol]:pl-6 [&_li_p]:my-[0.25em]",
  "[&_blockquote]:my-[1.2em] [&_blockquote]:border-l-2 [&_blockquote]:border-emerald-600 [&_blockquote]:pl-4 [&_blockquote]:font-display [&_blockquote]:text-[1.2rem] [&_blockquote]:text-emerald-800",
  "[&_a]:text-emerald-700 [&_a]:underline [&_a]:underline-offset-2",
  "[&_img]:my-[1.2em] [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl [&_img.ProseMirror-selectednode]:outline-2 [&_img.ProseMirror-selectednode]:outline-emerald-600",
  "[&_strong]:font-semibold [&_em]:[font-style:italic]",
  "[&_p.is-editor-empty:first-child]:before:pointer-events-none [&_p.is-editor-empty:first-child]:before:float-left [&_p.is-editor-empty:first-child]:before:h-0 [&_p.is-editor-empty:first-child]:before:text-ink-mute/60 [&_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]",
].join(" ");

function Tool({ icon, label, active, disabled, onClick }: { icon: IconName; label: string; active?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // keep the selection in the text while a button is pressed
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        "grid size-9 flex-none cursor-pointer place-items-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-35",
        active ? "bg-emerald-700 text-white" : "text-ink-soft hover:bg-ink/7 hover:text-ink",
      )}
    >
      <Icon name={icon} className="size-[1.1rem]" />
    </button>
  );
}

const Divider = () => <span aria-hidden className="mx-1 h-6 w-px flex-none bg-ink/12" />;

function Toolbar({ editor, onLink, onImage }: { editor: Editor; onLink: () => void; onImage: () => void }) {
  // re-render the buttons whenever the selection or the text changes
  const [, tick] = useState(0);
  useEffect(() => {
    const update = () => tick((value) => value + 1);
    editor.on("transaction", update);
    return () => {
      editor.off("transaction", update);
    };
  }, [editor]);

  const chain = () => editor.chain().focus();
  const block = editor.isActive("heading", { level: 2 }) ? "h2" : editor.isActive("heading", { level: 3 }) ? "h3" : "p";

  return (
    <div role="toolbar" aria-label="Formatting" className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 rounded-t-xl border-b border-ink/10 bg-mist/90 px-2 py-1.5 backdrop-blur">
      <select
        aria-label="Text style"
        value={block}
        onChange={(event) => {
          const value = event.target.value;
          if (value === "p") chain().setParagraph().run();
          else chain().setHeading({ level: value === "h2" ? 2 : 3 }).run();
        }}
        className="h-9 cursor-pointer rounded-md border border-ink/12 bg-white px-2 text-[0.84rem] text-ink outline-none focus:border-emerald-600"
      >
        <option value="p">Paragraph</option>
        <option value="h2">Heading</option>
        <option value="h3">Sub-heading</option>
      </select>
      <Divider />
      <Tool icon="bold" label="Bold" active={editor.isActive("bold")} onClick={() => chain().toggleBold().run()} />
      <Tool icon="italic" label="Italic" active={editor.isActive("italic")} onClick={() => chain().toggleItalic().run()} />
      <Tool icon="underline" label="Underline" active={editor.isActive("underline")} onClick={() => chain().toggleUnderline().run()} />
      <Divider />
      <Tool icon="listBullet" label="Bulleted list" active={editor.isActive("bulletList")} onClick={() => chain().toggleBulletList().run()} />
      <Tool icon="listNumber" label="Numbered list" active={editor.isActive("orderedList")} onClick={() => chain().toggleOrderedList().run()} />
      <Tool icon="blockquote" label="Quote" active={editor.isActive("blockquote")} onClick={() => chain().toggleBlockquote().run()} />
      <Divider />
      <Tool icon="link" label="Link" active={editor.isActive("link")} onClick={onLink} />
      <Tool icon="image" label="Picture" onClick={onImage} />
      <Divider />
      <Tool icon="alignLeft" label="Align left" active={editor.isActive({ textAlign: "left" })} onClick={() => chain().setTextAlign("left").run()} />
      <Tool icon="alignCenter" label="Align centre" active={editor.isActive({ textAlign: "center" })} onClick={() => chain().setTextAlign("center").run()} />
      <Tool icon="alignRight" label="Align right" active={editor.isActive({ textAlign: "right" })} onClick={() => chain().setTextAlign("right").run()} />
      <Divider />
      <Tool icon="undo" label="Undo" disabled={!editor.can().undo()} onClick={() => chain().undo().run()} />
      <Tool icon="redo" label="Redo" disabled={!editor.can().redo()} onClick={() => chain().redo().run()} />
    </div>
  );
}

export function RichTextEditor({ value, onChange, invalid }: { value: RichDoc; onChange: (value: RichDoc) => void; invalid?: boolean }) {
  const [linking, setLinking] = useState(false);
  const [href, setHref] = useState("");
  const [linkError, setLinkError] = useState("");
  const [picking, setPicking] = useState(false);

  const editor = useEditor({
    // the page is prerendered on the server, where there is no editor to draw
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        strike: false,
        horizontalRule: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", HTMLAttributes: { rel: "noopener noreferrer" } },
      }),
      Image.configure({ inline: false, allowBase64: false }),
      TextAlign.configure({ types: ["heading", "paragraph"], alignments: ["left", "center", "right"] }),
    ],
    content: value,
    editorProps: { attributes: { class: CONTENT, "aria-label": "Article text", role: "textbox", "aria-multiline": "true" } },
    onUpdate: ({ editor: current }) => onChange(current.getJSON() as RichDoc),
  });

  function openLink() {
    if (!editor) return;
    setHref((editor.getAttributes("link").href as string | undefined) ?? "");
    setLinkError("");
    setLinking(true);
  }

  function applyLink(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const trimmed = href.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setLinking(false);
      return;
    }
    // "example.com" is taken to mean "https://example.com"
    const address = /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    if (!safeHref(address)) {
      setLinkError("Enter a web address, for example https://example.com");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: address }).run();
    setLinking(false);
  }

  return (
    <div className={cn("rounded-xl border bg-white", invalid ? "border-alert" : "border-ink/15")}>
      {editor ? <Toolbar editor={editor} onLink={openLink} onImage={() => setPicking(true)} /> : <div className="h-12 rounded-t-xl border-b border-ink/10 bg-mist/90" />}
      <EditorContent editor={editor} />

      <Modal
        open={linking}
        onClose={() => setLinking(false)}
        title="Link"
        size="sm"
        footer={
          <>
            <Button onClick={() => setLinking(false)}>Cancel</Button>
            <Button variant="primary" type="submit" form="editor-link-form">
              Apply
            </Button>
          </>
        }
      >
        <form id="editor-link-form" onSubmit={applyLink}>
          <Field label="Web address" htmlFor="editor-link" error={linkError} hint="Leave empty to remove the link.">
            <Input id="editor-link" value={href} onChange={(event) => setHref(event.target.value)} placeholder="https://" invalid={Boolean(linkError)} data-autofocus />
          </Field>
        </form>
      </Modal>

      <MediaPicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(asset) => editor?.chain().focus().setImage({ src: asset.src, alt: asset.alt, width: asset.width, height: asset.height }).run()}
      />
    </div>
  );
}

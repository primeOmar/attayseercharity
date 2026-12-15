"use client";

import { useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Youtube from "@tiptap/extension-youtube";
import {
  Bold,
  Heading2,
  Heading3,
  ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
  Unlink,
  SquarePlay as YoutubeIcon,
} from "lucide-react";
import { safeHref } from "@/lib/content/fields";
import { cn } from "@/lib/utils";
import { MediaPicker } from "./media-picker";

/**
 * Rich text editor (Tiptap). Produces HTML limited to what the server-side
 * sanitizer allows: headings, lists, quotes, links, images and YouTube.
 */
export function RichTextEditor({
  value,
  onChange,
  id,
  invalid,
  minHeight = 180,
}: {
  value: string;
  onChange: (html: string) => void;
  id?: string;
  invalid?: boolean;
  minHeight?: number;
}) {
  const [picking, setPicking] = useState(false);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        code: false,
        codeBlock: false,
        link: { openOnClick: false, autolink: true, protocols: ["mailto", "tel"] },
      }),
      Image.configure({ inline: false }),
      Youtube.configure({ nocookie: true, width: 640, height: 360 }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        class: "rich-text max-w-none px-3.5 py-3 text-[0.95rem] text-stone-800 focus:outline-none",
        style: `min-height:${minHeight}px`,
        "aria-multiline": "true",
        role: "textbox",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });

  return (
    <div
      className={cn(
        "overflow-hidden rounded-lg border bg-white focus-within:border-stone-500",
        invalid ? "border-red-500" : "border-stone-300",
      )}
    >
      {editor ? <Toolbar editor={editor} onImage={() => setPicking(true)} /> : <div className="h-10 border-b border-stone-200 bg-stone-50" />}
      <EditorContent editor={editor} />
      {editor && (
        <MediaPicker
          open={picking}
          kind="image"
          onClose={() => setPicking(false)}
          onPick={(m) => editor.chain().focus().setImage({ src: m.src, alt: m.alt, title: m.alt || undefined }).run()}
        />
      )}
    </div>
  );
}

function Toolbar({ editor, onImage }: { editor: Editor; onImage: () => void }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      ul: e.isActive("bulletList"),
      ol: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      undo: e.can().undo(),
      redo: e.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();

  function setLink() {
    const prev = (editor.getAttributes("link").href as string | undefined) ?? "";
    const input = window.prompt("Link address (https://…, /page, mailto: or tel:)", prev);
    if (input === null) return;
    const href = safeHref(input);
    if (!input.trim()) c().extendMarkRange("link").unsetLink().run();
    else if (href) c().extendMarkRange("link").setLink({ href }).run();
    else window.alert("That link isn’t allowed. Use https://, /page, mailto: or tel:.");
  }

  function addVideo() {
    const url = window.prompt("YouTube video address");
    if (!url) return;
    if (!/^https:\/\/(www\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//.test(url.trim())) {
      window.alert("Paste a YouTube link (https://www.youtube.com/watch?v=… or https://youtu.be/…).");
      return;
    }
    c().setYoutubeVideo({ src: url.trim() }).run();
  }

  const groups: { label: string; icon: typeof Bold; on?: boolean; run: () => void; disabled?: boolean }[][] = [
    [
      { label: "Heading", icon: Heading2, on: s.h2, run: () => c().toggleHeading({ level: 2 }).run() },
      { label: "Subheading", icon: Heading3, on: s.h3, run: () => c().toggleHeading({ level: 3 }).run() },
    ],
    [
      { label: "Bold", icon: Bold, on: s.bold, run: () => c().toggleBold().run() },
      { label: "Italic", icon: Italic, on: s.italic, run: () => c().toggleItalic().run() },
      { label: "Underline", icon: UnderlineIcon, on: s.underline, run: () => c().toggleUnderline().run() },
      { label: "Strikethrough", icon: Strikethrough, on: s.strike, run: () => c().toggleStrike().run() },
    ],
    [
      { label: "Bulleted list", icon: List, on: s.ul, run: () => c().toggleBulletList().run() },
      { label: "Numbered list", icon: ListOrdered, on: s.ol, run: () => c().toggleOrderedList().run() },
      { label: "Quote", icon: Quote, on: s.quote, run: () => c().toggleBlockquote().run() },
      { label: "Divider", icon: Minus, run: () => c().setHorizontalRule().run() },
    ],
    [
      { label: s.link ? "Edit link" : "Add link", icon: Link2, on: s.link, run: setLink },
      ...(s.link ? [{ label: "Remove link", icon: Unlink, run: () => c().unsetLink().run() }] : []),
      { label: "Insert image", icon: ImageIcon, run: onImage },
      { label: "Embed YouTube video", icon: YoutubeIcon, run: addVideo },
    ],
    [
      { label: "Undo", icon: Undo2, run: () => c().undo().run(), disabled: !s.undo },
      { label: "Redo", icon: Redo2, run: () => c().redo().run(), disabled: !s.redo },
    ],
  ];

  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-stone-200 bg-stone-50 px-1.5 py-1">
      {groups.map((g, i) => (
        <div key={i} className={cn("flex items-center gap-0.5", i > 0 && "border-l border-stone-200 pl-1")}>
          {g.map((b) => (
            <button
              key={b.label}
              type="button"
              title={b.label}
              aria-label={b.label}
              aria-pressed={b.on}
              disabled={b.disabled}
              onClick={b.run}
              className={cn(
                "grid size-8 place-items-center rounded-md text-stone-600 hover:bg-stone-200 disabled:opacity-40",
                b.on && "bg-stone-900 text-white hover:bg-stone-800",
              )}
            >
              <b.icon aria-hidden="true" className="size-4" />
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

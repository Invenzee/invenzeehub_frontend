"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import DOMPurify from "isomorphic-dompurify";
import {
  AtSign,
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  Image as ImageIcon,
  Underline as UnderlineIcon,
  Heading2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";

const SANITIZE_OPTS = {
  ALLOWED_TAGS: [
    "p",
    "br",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "a",
    "ul",
    "ol",
    "li",
    "h1",
    "h2",
    "h3",
    "blockquote",
    "code",
    "pre",
    "img",
    "span",
  ],
  ALLOWED_ATTR: [
    "href",
    "target",
    "rel",
    "src",
    "alt",
    "title",
    "class",
    "data-mention-id",
    "data-type",
  ],
};

export function sanitizeHtml(html: string) {
  return DOMPurify.sanitize(html || "", SANITIZE_OPTS);
}

export function isEmptyHtml(html: string) {
  const text = sanitizeHtml(html)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .trim();
  return !text;
}

export type MentionUser = {
  id: string;
  name: string;
  avatarUrl?: string | null;
};

type MentionState = {
  query: string;
  from: number;
  to: number;
};

type RichTextEditorProps = {
  value: string;
  onChange?: (html: string) => void;
  editable?: boolean;
  placeholder?: string;
  className?: string;
  minHeight?: string;
  onImageUpload?: (file: File) => Promise<string | null>;
  mentionUsers?: MentionUser[];
  compact?: boolean;
};

function getMentionMatch(editor: Editor): MentionState | null {
  const { from, empty } = editor.state.selection;
  if (!empty) return null;
  const $from = editor.state.doc.resolve(from);
  const textBefore = $from.parent.textBetween(
    Math.max(0, $from.parentOffset - 64),
    $from.parentOffset,
    undefined,
    "\ufffc"
  );
  const match = textBefore.match(/@([\w.-]*)$/);
  if (!match) return null;
  const atIndex = textBefore.length - match[0].length;
  if (atIndex > 0 && /[\w.]/.test(textBefore[atIndex - 1] ?? "")) return null;
  return {
    query: match[1] ?? "",
    from: from - match[0].length,
    to: from,
  };
}

function mentionHandle(name: string) {
  return name.replace(/\s+/g, "").toLowerCase() || "user";
}

export function RichTextEditor({
  value,
  onChange,
  editable = true,
  placeholder = "Write something…",
  className,
  minHeight = "120px",
  onImageUpload,
  mentionUsers,
  compact = false,
}: RichTextEditorProps) {
  const [mention, setMention] = useState<MentionState | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(
    null
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<Editor | null>(null);
  const mentionUsersRef = useRef(mentionUsers);
  const mentionRef = useRef(mention);
  const mentionIndexRef = useRef(mentionIndex);

  useEffect(() => {
    mentionUsersRef.current = mentionUsers;
  }, [mentionUsers]);

  useEffect(() => {
    mentionRef.current = mention;
  }, [mention]);

  useEffect(() => {
    mentionIndexRef.current = mentionIndex;
  }, [mentionIndex]);

  const filteredMentions = useMemo(() => {
    if (!mention || !mentionUsers?.length) return [];
    const q = mention.query.toLowerCase();
    return mentionUsers
      .filter((u) => {
        const handle = mentionHandle(u.name);
        return !q || u.name.toLowerCase().includes(q) || handle.includes(q);
      })
      .slice(0, 8);
  }, [mention, mentionUsers]);

  const filteredRef = useRef(filteredMentions);
  useEffect(() => {
    filteredRef.current = filteredMentions;
  }, [filteredMentions]);

  useEffect(() => {
    setMentionIndex(0);
  }, [mention?.query, mention?.from]);

  useEffect(() => {
    if (!mention || !filteredMentions.length || !rootRef.current) {
      setMenuPos(null);
      return;
    }
    const rect = rootRef.current.getBoundingClientRect();
    const menuHeight = Math.min(224, filteredMentions.length * 40 + 8);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openAbove = spaceBelow < menuHeight + 12;
    setMenuPos({
      top: openAbove
        ? Math.max(8, rect.top - menuHeight - 4)
        : rect.bottom + 4,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 272)),
    });
  }, [mention, filteredMentions.length]);

  const syncMention = useCallback((ed: Editor) => {
    if (!mentionUsersRef.current?.length) {
      setMention(null);
      return;
    }
    setMention(getMentionMatch(ed));
  }, []);

  const insertMention = useCallback(
    (user: MentionUser, range?: MentionState | null) => {
      const ed = editorRef.current;
      if (!ed) return;
      const active = range ?? mentionRef.current;
      const handle = mentionHandle(user.name);
      const html = `<a href="#mention:${user.id}" class="mention" data-mention-id="${user.id}">@${handle}</a>&nbsp;`;
      if (active) {
        ed.chain()
          .focus()
          .deleteRange({ from: active.from, to: active.to })
          .insertContent(html)
          .run();
      } else {
        ed.chain().focus().insertContent(html).run();
      }
      setMention(null);
    },
    []
  );

  const insertMentionRef = useRef(insertMention);
  useEffect(() => {
    insertMentionRef.current = insertMention;
  }, [insertMention]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Underline,
      Link.configure({
        openOnClick: !editable,
        HTMLAttributes: {
          class: "text-sky-400 underline",
          rel: "noopener noreferrer",
          target: "_blank",
        },
        validate: (href) => Boolean(href),
      }),
      Image.configure({
        HTMLAttributes: { class: "max-w-full rounded-md my-2" },
      }),
      Placeholder.configure({ placeholder }),
    ],
    content: sanitizeHtml(value || ""),
    editable,
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      onChange?.(ed.getHTML());
      syncMention(ed);
    },
    onSelectionUpdate: ({ editor: ed }) => {
      syncMention(ed);
    },
    editorProps: {
      attributes: {
        class: cn(
          "prose prose-invert max-w-none px-3 py-2 text-sm text-white/90 outline-none focus:outline-none",
          "[&_a]:text-sky-400 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5",
          "[&_.mention]:inline-flex [&_.mention]:rounded-full [&_.mention]:bg-[#579dff]/25 [&_.mention]:px-1.5 [&_.mention]:py-0.5 [&_.mention]:text-[#9ec2ff]"
        ),
        style: `min-height: ${minHeight}`,
      },
      handleKeyDown: (_view, event) => {
        const active = mentionRef.current;
        const list = filteredRef.current;
        if (!active || list.length === 0) return false;

        if (event.key === "ArrowDown") {
          event.preventDefault();
          setMentionIndex((i) => (i + 1) % list.length);
          return true;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setMentionIndex((i) => (i - 1 + list.length) % list.length);
          return true;
        }
        if (event.key === "Enter" || event.key === "Tab") {
          event.preventDefault();
          const user = list[mentionIndexRef.current] ?? list[0];
          if (user) insertMentionRef.current(user, active);
          return true;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          setMention(null);
          return true;
        }
        return false;
      },
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const next = sanitizeHtml(value || "");
    if (next !== current && next !== `<p>${current}</p>`) {
      editor.commands.setContent(next, { emitUpdate: false });
    }
  }, [value, editor]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
  }, [editable, editor]);

  if (!editable && !editor) {
    return (
      <div
        className={cn(
          "prose prose-invert max-w-none text-sm text-white/80 [&_a]:text-sky-400",
          className
        )}
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(value) }}
      />
    );
  }

  if (!editor) return null;

  function setLink() {
    if (!editor) return;
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Enter URL", prev || "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }

  async function addImage() {
    if (!editor) return;
    if (onImageUpload) {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*";
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        const url = await onImageUpload(file);
        if (url) editor.chain().focus().setImage({ src: url }).run();
      };
      input.click();
      return;
    }
    const url = window.prompt("Image URL");
    if (url) editor.chain().focus().setImage({ src: url }).run();
  }

  function openMentionFromToolbar() {
    if (!editor || !mentionUsers?.length) return;
    const { from } = editor.state.selection;
    editor.chain().focus().insertContent("@").run();
    setMention({ query: "", from, to: from + 1 });
    setMentionIndex(0);
  }

  const showMentionMenu = Boolean(
    mention && filteredMentions.length > 0 && menuPos && typeof document !== "undefined"
  );

  return (
    <div
      ref={rootRef}
      className={cn(
        "relative rounded-lg ring-1 ring-white/10",
        editable && "focus-within:ring-sky-500/60",
        className
      )}
    >
      {editable ? (
        <div className="flex flex-wrap items-center gap-0.5 border-b border-white/10 bg-white/5 px-1.5 py-1">
          {!compact ? (
            <ToolbarBtn
              active={editor.isActive("heading", { level: 2 })}
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              title="Heading"
            >
              <Heading2 className="size-3.5" />
            </ToolbarBtn>
          ) : null}
          <ToolbarBtn
            active={editor.isActive("bold")}
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold"
          >
            <Bold className="size-3.5" />
          </ToolbarBtn>
          <ToolbarBtn
            active={editor.isActive("italic")}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic"
          >
            <Italic className="size-3.5" />
          </ToolbarBtn>
          {!compact ? (
            <ToolbarBtn
              active={editor.isActive("underline")}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              title="Underline"
            >
              <UnderlineIcon className="size-3.5" />
            </ToolbarBtn>
          ) : null}
          <ToolbarBtn
            active={editor.isActive("bulletList")}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            title="Bullet list"
          >
            <List className="size-3.5" />
          </ToolbarBtn>
          {!compact ? (
            <ToolbarBtn
              active={editor.isActive("orderedList")}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              title="Numbered list"
            >
              <ListOrdered className="size-3.5" />
            </ToolbarBtn>
          ) : null}
          <ToolbarBtn active={editor.isActive("link")} onClick={setLink} title="Link">
            <Link2 className="size-3.5" />
          </ToolbarBtn>
          <ToolbarBtn onClick={addImage} title="Image">
            <ImageIcon className="size-3.5" />
          </ToolbarBtn>
          {mentionUsers && mentionUsers.length > 0 ? (
            <ToolbarBtn onClick={openMentionFromToolbar} title="Mention">
              <AtSign className="size-3.5" />
            </ToolbarBtn>
          ) : null}
        </div>
      ) : null}

      <EditorContent editor={editor} />

      {showMentionMenu && menuPos
        ? createPortal(
            <div
              className="fixed z-[80] max-h-56 w-64 overflow-y-auto rounded-lg bg-[#1d2125] p-1 shadow-xl ring-1 ring-white/15"
              style={{ top: menuPos.top, left: menuPos.left }}
            >
              {filteredMentions.map((u, i) => (
                <button
                  key={u.id}
                  type="button"
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-white/85",
                    i === mentionIndex ? "bg-white/15" : "hover:bg-white/10"
                  )}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertMention(u, mention);
                  }}
                  onMouseEnter={() => setMentionIndex(i)}
                >
                  <UserAvatar name={u.name} avatarUrl={u.avatarUrl} size="sm" />
                  <span className="min-w-0 truncate font-medium">{u.name}</span>
                </button>
              ))}
            </div>,
            document.body
          )
        : null}
    </div>
  );
}

function ToolbarBtn({
  children,
  onClick,
  active,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  title?: string;
}) {
  return (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      title={title}
      className={cn(
        "size-7 text-white/60 hover:bg-white/10 hover:text-white",
        active && "bg-white/15 text-white"
      )}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

export function RichTextHtml({ html, className }: { html: string; className?: string }) {
  if (isEmptyHtml(html)) {
    return <p className={cn("text-sm text-white/40", className)}>No description</p>;
  }
  return (
    <div
      className={cn(
        "prose prose-invert max-w-none text-sm text-white/90 [&_a]:cursor-pointer [&_a]:text-sky-400 [&_a]:underline [&_a]:underline-offset-2 hover:[&_a]:text-[#8ab4f8] [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5",
        "[&_a.mention]:inline-flex [&_a.mention]:cursor-pointer [&_a.mention]:items-center [&_a.mention]:rounded-full [&_a.mention]:bg-[#579dff]/25 [&_a.mention]:px-1.5 [&_a.mention]:py-0.5 [&_a.mention]:text-[0.8rem] [&_a.mention]:font-medium [&_a.mention]:text-[#9ec2ff] [&_a.mention]:no-underline hover:[&_a.mention]:brightness-110",
        "[&_.mention]:inline-flex [&_.mention]:items-center [&_.mention]:rounded-full [&_.mention]:bg-[#579dff]/25 [&_.mention]:px-1.5 [&_.mention]:py-0.5 [&_.mention]:text-[0.8rem] [&_.mention]:font-medium [&_.mention]:text-[#9ec2ff]",
        className
      )}
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }}
    />
  );
}

export function extractMentionIds(html: string): string[] {
  const ids = new Set<string>();
  const attrRe = /data-mention-id="([^"]+)"/g;
  const hrefRe = /#mention:([a-f0-9]{24})/gi;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(html))) ids.add(match[1]);
  while ((match = hrefRe.exec(html))) ids.add(match[1]);
  return [...ids];
}

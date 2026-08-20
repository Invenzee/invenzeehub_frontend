"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Link2,
  List,
  ListOrdered,
  Quote,
  Code,
  Code2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  sanitizeHtml,
  isEmptyHtml,
  extractMentionIds,
  type MentionUser,
} from "@/components/editor/rich-text-editor";
import { AddLinkDialog } from "@/components/chat/add-link-dialog";

type MentionState = {
  query: string;
  from: number;
  to: number;
};

export type ChatRichEditorHandle = {
  focus: () => void;
  clear: () => void;
  getHTML: () => string;
  isEmpty: () => boolean;
  insertEmoji: (emoji: string) => void;
  openMention: () => void;
  getMentionIds: () => string[];
  setContent: (html: string) => void;
};

type ChatRichEditorProps = {
  value?: string;
  onChange?: (html: string) => void;
  placeholder?: string;
  disabled?: boolean;
  mentionUsers?: MentionUser[];
  showFormatBar?: boolean;
  onSubmit?: () => void;
  onTyping?: () => void;
  className?: string;
  minHeight?: string;
  autofocus?: boolean;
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

/** Toggle list on the current textblock only (Slack-like). */
function toggleListAtCursor(editor: Editor, kind: "bulletList" | "orderedList") {
  const chain = editor.chain().focus();
  if (kind === "bulletList") {
    chain.toggleBulletList().run();
  } else {
    chain.toggleOrderedList().run();
  }
}

function FormatBtn({
  children,
  onClick,
  active,
  title,
  shortcut,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  title: string;
  shortcut?: string;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      disabled={disabled}
      title={shortcut ? `${title} (${shortcut})` : title}
      aria-label={title}
      className={cn(
        "size-7 text-muted-foreground hover:bg-muted hover:text-foreground",
        active && "bg-muted text-foreground"
      )}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function FormatDivider() {
  return <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />;
}

export const ChatRichEditor = forwardRef<ChatRichEditorHandle, ChatRichEditorProps>(
  function ChatRichEditor(
    {
      value = "",
      onChange,
      placeholder = "Message…",
      disabled,
      mentionUsers,
      showFormatBar = true,
      onSubmit,
      onTyping,
      className,
      minHeight = "44px",
      autofocus,
    },
    ref
  ) {
    const [mention, setMention] = useState<MentionState | null>(null);
    const [mentionIndex, setMentionIndex] = useState(0);
    const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const editorRef = useRef<Editor | null>(null);
    const mentionUsersRef = useRef(mentionUsers);
    const mentionRef = useRef(mention);
    const mentionIndexRef = useRef(mentionIndex);
    const onSubmitRef = useRef(onSubmit);
    const onTypingRef = useRef(onTyping);

    useEffect(() => {
      mentionUsersRef.current = mentionUsers;
    }, [mentionUsers]);
    useEffect(() => {
      mentionRef.current = mention;
    }, [mention]);
    useEffect(() => {
      mentionIndexRef.current = mentionIndex;
    }, [mentionIndex]);
    useEffect(() => {
      onSubmitRef.current = onSubmit;
    }, [onSubmit]);
    useEffect(() => {
      onTypingRef.current = onTyping;
    }, [onTyping]);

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
        top: openAbove ? Math.max(8, rect.top - menuHeight - 4) : rect.bottom + 4,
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

    const insertMention = useCallback((user: MentionUser, range?: MentionState | null) => {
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
    }, []);

    const insertMentionRef = useRef(insertMention);
    useEffect(() => {
      insertMentionRef.current = insertMention;
    }, [insertMention]);

    const lastEmittedHtml = useRef(sanitizeHtml(value || ""));
    const [linkOpen, setLinkOpen] = useState(false);
    const [linkText, setLinkText] = useState("");
    const [linkHref, setLinkHref] = useState("");
    const savedSelection = useRef<{ from: number; to: number } | null>(null);

    const isMac =
      typeof navigator !== "undefined" &&
      /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

    const editor = useEditor({
      extensions: [
        StarterKit.configure({
          heading: false,
          horizontalRule: false,
          // Prefer real paragraphs over hard breaks so lists apply per line.
          hardBreak: false,
        }),
        Underline,
        Link.configure({
          openOnClick: false,
          HTMLAttributes: {
            class: "text-primary underline underline-offset-2",
            rel: "noopener noreferrer",
            target: "_blank",
          },
          validate: (href) => Boolean(href),
        }),
        Placeholder.configure({ placeholder }),
      ],
      content: sanitizeHtml(value || ""),
      editable: !disabled,
      immediatelyRender: false,
      autofocus: autofocus ? "end" : false,
      onUpdate: ({ editor: ed }) => {
        const html = ed.getHTML();
        lastEmittedHtml.current = html;
        onChange?.(html);
        syncMention(ed);
        onTypingRef.current?.();
      },
      onSelectionUpdate: ({ editor: ed }) => {
        syncMention(ed);
      },
      editorProps: {
        attributes: {
          class: cn(
            "chat-composer-prose max-w-none px-3 py-2 text-sm text-foreground outline-none",
            "[&_p]:my-0 [&_p+p]:mt-1",
            "[&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5",
            "[&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5",
            "[&_blockquote]:my-1 [&_blockquote]:border-l-4 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground",
            "[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em]",
            "[&_pre]:my-1 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-2 [&_pre]:font-mono [&_pre]:text-[0.85em]",
            "[&_pre_code]:bg-transparent [&_pre_code]:p-0",
            "[&_.mention]:inline-flex [&_.mention]:rounded [&_.mention]:bg-primary/15 [&_.mention]:px-1 [&_.mention]:font-medium [&_.mention]:text-primary"
          ),
          style: `min-height: ${minHeight}`,
        },
        handleKeyDown: (view, event) => {
          const active = mentionRef.current;
          const list = filteredRef.current;
          if (active && list.length > 0) {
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
          }

          // Shift+Enter → new paragraph (lists apply per line like Slack)
          if (event.key === "Enter" && event.shiftKey) {
            event.preventDefault();
            editorRef.current?.commands.splitBlock();
            return true;
          }

          if (event.key === "Enter") {
            const ed = editorRef.current;
            // Inside a list, Enter creates the next item (don't send)
            if (
              ed &&
              (ed.isActive("bulletList") ||
                ed.isActive("orderedList") ||
                ed.isActive("codeBlock"))
            ) {
              return false;
            }
            event.preventDefault();
            onSubmitRef.current?.();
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
      editor.setEditable(!disabled);
    }, [editor, disabled]);

    // Only apply external value changes (clear / edit load). Do not reset on self-emitted HTML
    // or the caret jumps to the first line and list formatting hits the wrong block.
    useEffect(() => {
      if (!editor || value === undefined) return;
      const next = sanitizeHtml(value || "");
      if (next === lastEmittedHtml.current) return;
      lastEmittedHtml.current = next;
      editor.commands.setContent(next, { emitUpdate: false });
    }, [value, editor]);

    useImperativeHandle(
      ref,
      () => ({
        focus: () => editorRef.current?.commands.focus("end"),
        clear: () => {
          lastEmittedHtml.current = "<p></p>";
          editorRef.current?.commands.clearContent(true);
          onChange?.("<p></p>");
        },
        getHTML: () => editorRef.current?.getHTML() || "",
        isEmpty: () => isEmptyHtml(editorRef.current?.getHTML() || ""),
        insertEmoji: (emoji: string) => {
          editorRef.current?.chain().focus().insertContent(emoji).run();
        },
        openMention: () => {
          const ed = editorRef.current;
          if (!ed) return;
          const { from } = ed.state.selection;
          ed.chain().focus().insertContent("@").run();
          setMention({ query: "", from, to: from + 1 });
          setMentionIndex(0);
        },
        getMentionIds: () => extractMentionIds(editorRef.current?.getHTML() || ""),
        setContent: (html: string) => {
          const next = sanitizeHtml(html);
          lastEmittedHtml.current = next;
          editorRef.current?.commands.setContent(next, {
            emitUpdate: false,
          });
        },
      }),
      [onChange]
    );

    function openLinkDialog() {
      if (!editor) return;
      const { from, to, empty } = editor.state.selection;
      savedSelection.current = { from, to };
      const selected = empty
        ? ""
        : editor.state.doc.textBetween(from, to, " ");
      const existingHref = editor.getAttributes("link").href as string | undefined;
      setLinkText(selected || existingHref || "");
      setLinkHref(existingHref || "https://");
      setLinkOpen(true);
    }

    function applyLink({ text, href }: { text: string; href: string }) {
      if (!editor) return;
      const sel = savedSelection.current;
      if (sel) {
        editor.chain().focus().setTextSelection(sel).run();
      }

      const { from, to, empty } = editor.state.selection;
      const selected = empty ? "" : editor.state.doc.textBetween(from, to, " ");

      if (!empty) {
        const chain = editor.chain().focus();
        if (text && text !== selected) {
          chain.insertContentAt({ from, to }, text).setTextSelection({
            from,
            to: from + text.length,
          });
        }
        chain.extendMarkRange("link").setLink({ href }).run();
        return;
      }

      const safeHref = href.replace(/"/g, "&quot;");
      const safeText = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      editor
        .chain()
        .focus()
        .insertContent(
          `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${safeText}</a>`
        )
        .run();
    }

    const mod = isMac ? "⌘" : "Ctrl";
    const showMentionMenu = Boolean(
      mention && filteredMentions.length > 0 && menuPos && typeof document !== "undefined"
    );

    if (!editor) {
      return (
        <div className={cn("min-h-[44px] px-3 py-2 text-sm text-muted-foreground", className)}>
          Loading…
        </div>
      );
    }

    return (
      <div ref={rootRef} className={cn("relative", className)}>
        {showFormatBar ? (
          <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/40 px-1.5 py-1">
            <FormatBtn
              title="Bold"
              shortcut={`${mod} B`}
              active={editor.isActive("bold")}
              disabled={disabled}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold className="size-3.5" />
            </FormatBtn>
            <FormatBtn
              title="Italic"
              shortcut={`${mod} I`}
              active={editor.isActive("italic")}
              disabled={disabled}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic className="size-3.5" />
            </FormatBtn>
            <FormatBtn
              title="Underline"
              shortcut={`${mod} U`}
              active={editor.isActive("underline")}
              disabled={disabled}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <UnderlineIcon className="size-3.5" />
            </FormatBtn>
            <FormatBtn
              title="Strikethrough"
              shortcut={`${mod} Shift X`}
              active={editor.isActive("strike")}
              disabled={disabled}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough className="size-3.5" />
            </FormatBtn>
            <FormatDivider />
            <FormatBtn
              title="Link"
              shortcut={`${mod} Shift U`}
              active={editor.isActive("link")}
              disabled={disabled}
              onClick={openLinkDialog}
            >
              <Link2 className="size-3.5" />
            </FormatBtn>
            <FormatDivider />
            <FormatBtn
              title="Ordered list"
              active={editor.isActive("orderedList")}
              disabled={disabled}
              onClick={() => toggleListAtCursor(editor, "orderedList")}
            >
              <ListOrdered className="size-3.5" />
            </FormatBtn>
            <FormatBtn
              title="Bulleted list"
              active={editor.isActive("bulletList")}
              disabled={disabled}
              onClick={() => toggleListAtCursor(editor, "bulletList")}
            >
              <List className="size-3.5" />
            </FormatBtn>
            <FormatDivider />
            <FormatBtn
              title="Blockquote"
              active={editor.isActive("blockquote")}
              disabled={disabled}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <Quote className="size-3.5" />
            </FormatBtn>
            <FormatDivider />
            <FormatBtn
              title="Code"
              shortcut={`${mod} Shift C`}
              active={editor.isActive("code")}
              disabled={disabled}
              onClick={() => editor.chain().focus().toggleCode().run()}
            >
              <Code className="size-3.5" />
            </FormatBtn>
            <FormatBtn
              title="Code block"
              shortcut={`${mod} Alt Shift C`}
              active={editor.isActive("codeBlock")}
              disabled={disabled}
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            >
              <Code2 className="size-3.5" />
            </FormatBtn>
          </div>
        ) : null}

        <EditorContent editor={editor} />

        <AddLinkDialog
          open={linkOpen}
          onOpenChange={setLinkOpen}
          initialText={linkText}
          initialHref={linkHref}
          onSave={applyLink}
        />

        {showMentionMenu && menuPos
          ? createPortal(
              <div
                className="fixed z-[80] max-h-56 w-64 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-lg"
                style={{ top: menuPos.top, left: menuPos.left }}
              >
                {filteredMentions.map((u, i) => (
                  <button
                    key={u.id}
                    type="button"
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm",
                      i === mentionIndex ? "bg-muted" : "hover:bg-muted/70"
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
);

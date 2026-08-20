"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { sanitizeHtml } from "@/components/editor/rich-text-editor";
import {
  ChatAudioPlayer,
  ChatVideoPlayer,
  ComposerMediaPreview,
} from "@/components/chat/chat-media-players";
import { classifyChatAttachment } from "@/lib/chat-media";
import type { MessageAttachment } from "@/lib/types";

function looksLikeHtml(text: string) {
  return /<\/?[a-z][\s\S]*>/i.test(text);
}

export function MessageBody({
  text,
  contentFormat,
  className,
}: {
  text: string;
  contentFormat?: "plain" | "html";
  className?: string;
}) {
  const isHtml = contentFormat === "html" || (contentFormat !== "plain" && looksLikeHtml(text));
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isHtml || !containerRef.current) return;
    const root = containerRef.current;
    const blocks = root.querySelectorAll("pre");
    blocks.forEach((pre) => {
      if (pre.querySelector("[data-code-copy]")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-code-copy", "1");
      btn.className =
        "absolute right-2 top-2 rounded border border-border bg-background/90 px-1.5 py-0.5 text-[0.65rem] text-muted-foreground hover:text-foreground";
      btn.textContent = "Copy";
      btn.addEventListener("click", async () => {
        const code = pre.querySelector("code")?.textContent || pre.textContent || "";
        try {
          await navigator.clipboard.writeText(code);
          btn.textContent = "Copied";
          setTimeout(() => {
            btn.textContent = "Copy";
          }, 1200);
        } catch {
          btn.textContent = "Failed";
        }
      });
      pre.classList.add("relative");
      pre.appendChild(btn);
    });
  }, [isHtml, text]);

  if (!text?.trim()) return null;

  if (!isHtml) {
    return (
      <p className={cn("mt-0.5 whitespace-pre-wrap text-sm leading-relaxed break-words", className)}>
        {text}
      </p>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "chat-message-body mt-0.5 max-w-none text-sm leading-relaxed break-words",
        "[&_p]:my-0 [&_p+p]:mt-1",
        "[&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5",
        "[&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5",
        "[&_blockquote]:my-1 [&_blockquote]:border-l-4 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground",
        "[&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.85em]",
        "[&_pre]:my-1.5 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-2 [&_pre]:pr-14 [&_pre]:font-mono [&_pre]:text-[0.85em]",
        "[&_pre_code]:bg-transparent [&_pre_code]:p-0",
        "[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2",
        "[&_a.mention]:rounded [&_a.mention]:bg-[#f2c744]/35 [&_a.mention]:px-1 [&_a.mention]:font-medium [&_a.mention]:text-foreground [&_a.mention]:no-underline dark:[&_a.mention]:bg-primary/20 dark:[&_a.mention]:text-primary",
        "[&_strong]:font-semibold [&_em]:italic [&_u]:underline [&_s]:line-through",
        className
      )}
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(text) }}
    />
  );
}

export function MessageAttachments({
  attachments,
  sender,
  createdAt,
}: {
  attachments: MessageAttachment[];
  sender?: { name?: string; avatarUrl?: string | null };
  createdAt?: string;
}) {
  if (!attachments?.length) return null;

  const media = attachments.filter((a) => {
    const kind = classifyChatAttachment(a);
    return kind === "video" || kind === "audio";
  });
  const images = attachments.filter((a) => classifyChatAttachment(a) === "image");
  const files = attachments.filter((a) => classifyChatAttachment(a) === "file");
  const allDownloadable = [...media, ...images, ...files];

  return (
    <div className="mt-2 flex flex-col gap-2">
      {allDownloadable.length > 1 ? (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/80">
            {allDownloadable.length} files
          </span>
          <a
            href={allDownloadable[0]?.url}
            download
            className="inline-flex items-center gap-1 hover:text-foreground"
            onClick={(e) => {
              e.preventDefault();
              allDownloadable.forEach((att) => {
                const a = document.createElement("a");
                a.href = att.url;
                a.download = att.filename || "file";
                a.target = "_blank";
                a.rel = "noreferrer";
                a.click();
              });
            }}
          >
            Download all
          </a>
        </div>
      ) : null}

      {media.length > 0 ? (
        <div className="flex flex-col gap-2">
          {media.map((att, idx) => {
            const key = att._id || `${att.url}-${idx}`;
            if (classifyChatAttachment(att) === "video") {
              return (
                <ChatVideoPlayer
                  key={key}
                  src={att.url}
                  filename={att.filename}
                  sender={sender}
                  createdAt={createdAt}
                />
              );
            }
            return (
              <ChatAudioPlayer key={key} src={att.url} filename={att.filename} />
            );
          })}
        </div>
      ) : null}

      {images.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {images.map((att, idx) => (
            <a
              key={att._id || `${att.url}-${idx}`}
              href={att.url}
              target="_blank"
              rel="noreferrer"
              className="inline-block max-w-sm overflow-hidden rounded-lg border border-border"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={att.url}
                alt={att.filename}
                className="max-h-64 w-auto object-contain"
              />
            </a>
          ))}
        </div>
      ) : null}

      {files.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {files.map((att, idx) => (
            <a
              key={att._id || `${att.url}-${idx}`}
              href={att.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs hover:bg-muted"
            >
              <span className="truncate font-medium">{att.filename}</span>
            </a>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AttachmentChip({
  att,
  onRemove,
}: {
  att: MessageAttachment;
  onRemove?: () => void;
}) {
  const kind = classifyChatAttachment(att);
  if (kind === "video" || kind === "audio") {
    return <ComposerMediaPreview att={att} onRemove={onRemove} />;
  }
  return (
    <div className="relative flex max-w-[200px] items-center gap-2 rounded-lg border border-border bg-background px-2 py-1.5 text-xs">
      {kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={att.url} alt="" className="size-8 rounded object-cover" />
      ) : null}
      <span className="min-w-0 truncate">{att.filename}</span>
      {onRemove ? (
        <button
          type="button"
          className="rounded p-0.5 hover:bg-muted"
          onClick={onRemove}
          aria-label="Remove attachment"
        >
          ×
        </button>
      ) : null}
    </div>
  );
}

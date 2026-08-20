/** Shared chat media type helpers (mime + filename fallbacks for legacy bad uploads). */

export type ChatMediaKind = "video" | "audio" | "image" | "file";

function baseMime(mime?: string | null) {
  return String(mime || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
}

export function classifyChatAttachment(att: {
  mimeType?: string | null;
  filename?: string | null;
  resourceType?: string | null;
}): ChatMediaKind {
  const mime = baseMime(att.mimeType);
  const name = String(att.filename || "").toLowerCase();
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".")) : "";

  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";

  // Legacy / busboy-corrupted uploads (e.g. text/plain for codec MIME)
  if (ext === ".webm" || ext === ".mp4" || ext === ".mov" || ext === ".m4v") {
    if (name.startsWith("voice-") || name.includes("audio")) return "audio";
    if (name.startsWith("clip-") || name.includes("video")) return "video";
    // Default webm/mp4 without prefix → video (clips are the common case)
    return "video";
  }
  if (
    ext === ".mp3" ||
    ext === ".wav" ||
    ext === ".ogg" ||
    ext === ".m4a" ||
    ext === ".aac"
  ) {
    return "audio";
  }
  if ([".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg"].includes(ext)) {
    return "image";
  }

  if (att.resourceType === "video" && (ext === ".webm" || !ext)) {
    // Cloudinary stores both audio and video as resourceType video —
    // prefer filename when possible; otherwise treat as video.
    if (name.startsWith("voice-")) return "audio";
    return "video";
  }

  return "file";
}

export function isChatVideo(att: {
  mimeType?: string | null;
  filename?: string | null;
  resourceType?: string | null;
}) {
  return classifyChatAttachment(att) === "video";
}

export function isChatAudio(att: {
  mimeType?: string | null;
  filename?: string | null;
  resourceType?: string | null;
}) {
  return classifyChatAttachment(att) === "audio";
}

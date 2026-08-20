export type BoardBackground =
  | { type: "image"; value: string }
  | { type: "color"; value: string };

export const BOARD_BG_IMAGES: { id: string; url: string; thumb: string }[] = [
  {
    id: "city-dusk",
    url: "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=2000&q=80",
    thumb:
      "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=200&q=60",
  },
  {
    id: "mountains",
    url: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=2000&q=80",
    thumb:
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=200&q=60",
  },
  {
    id: "forest",
    url: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=2000&q=80",
    thumb:
      "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=200&q=60",
  },
  {
    id: "ocean",
    url: "https://images.unsplash.com/photo-1505144808419-1957a94ca61e?auto=format&fit=crop&w=2000&q=80",
    thumb:
      "https://images.unsplash.com/photo-1505144808419-1957a94ca61e?auto=format&fit=crop&w=200&q=60",
  },
];

export const BOARD_BG_COLORS: { id: string; value: string }[] = [
  { id: "navy", value: "linear-gradient(135deg, #1e3a5f 0%, #0f172a 100%)" },
  { id: "cyan", value: "linear-gradient(135deg, #0e7490 0%, #164e63 100%)" },
  { id: "blue", value: "linear-gradient(135deg, #1d4ed8 0%, #1e3a8a 100%)" },
  { id: "violet", value: "linear-gradient(135deg, #7c3aed 0%, #4c1d95 100%)" },
  { id: "rose", value: "linear-gradient(135deg, #db2777 0%, #9d174d 100%)" },
];

export const DEFAULT_BOARD_BACKGROUND: BoardBackground = {
  type: "image",
  value: BOARD_BG_IMAGES[0].url,
};

const storageKey = (boardId: string) => `invenzee:board-bg:${boardId}`;

export function getBoardBackground(boardId: string): BoardBackground {
  if (typeof window === "undefined") return DEFAULT_BOARD_BACKGROUND;
  try {
    const raw = localStorage.getItem(storageKey(boardId));
    if (!raw) return DEFAULT_BOARD_BACKGROUND;
    const parsed = JSON.parse(raw) as BoardBackground;
    if (parsed?.type && parsed?.value) return parsed;
  } catch {
    /* ignore */
  }
  return DEFAULT_BOARD_BACKGROUND;
}

export function setBoardBackground(boardId: string, bg: BoardBackground) {
  if (typeof window === "undefined") return;
  localStorage.setItem(storageKey(boardId), JSON.stringify(bg));
}

export function clearBoardBackground(boardId: string) {
  if (typeof window === "undefined") return;
  localStorage.removeItem(storageKey(boardId));
}

export function boardBackgroundCss(bg: BoardBackground): string {
  if (bg.type === "color") {
    return bg.value;
  }
  return `linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.55)), url('${bg.value}') center / cover no-repeat`;
}

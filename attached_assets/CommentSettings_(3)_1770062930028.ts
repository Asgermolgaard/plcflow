export type CommentDensity = "minimal" | "normal" | "verbose";

export type CommentPrefs = {
  enabled: boolean;          // main toggle
  advancedOpen: boolean;     // UI state only
  density: CommentDensity;

  headers: boolean;
  mappings: boolean;         // only meaningful when DS exists
  explanations: boolean;
  originalStl: boolean;
};

export const DEFAULT_COMMENT_PREFS: CommentPrefs = {
  enabled: false,
  advancedOpen: false,
  density: "minimal",

  headers: true,
  mappings: false,
  explanations: false,
  originalStl: false,
};

const STORAGE_KEY = "plcflow_comment_prefs_v1";

export function loadCommentPrefs(): CommentPrefs {
  if (typeof window === "undefined") return DEFAULT_COMMENT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COMMENT_PREFS;
    const parsed = JSON.parse(raw);

    return {
      ...DEFAULT_COMMENT_PREFS,
      ...parsed,
      // hard guard types:
      enabled: Boolean(parsed.enabled),
      advancedOpen: Boolean(parsed.advancedOpen),
      density: (["minimal", "normal", "verbose"].includes(parsed.density) ? parsed.density : "minimal"),
      headers: Boolean(parsed.headers),
      mappings: Boolean(parsed.mappings),
      explanations: Boolean(parsed.explanations),
      originalStl: Boolean(parsed.originalStl),
    };
  } catch {
    return DEFAULT_COMMENT_PREFS;
  }
}

export function saveCommentPrefs(prefs: CommentPrefs) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
}

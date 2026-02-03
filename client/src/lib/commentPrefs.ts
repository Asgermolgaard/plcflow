export type CommentPrefs = {
  sectionHeaders: boolean;     // // ---
  variableMappings: boolean;   // // MAP:
  logicExplanations: boolean;  // // WHY:
  originalStlLines: boolean;   // // STL:
};

export const DEFAULT_COMMENT_PREFS: CommentPrefs = {
  sectionHeaders: false,
  variableMappings: false,
  logicExplanations: false,
  originalStlLines: false,
};

const STORAGE_KEY = "plcflow_comment_prefs_v2";

export function loadCommentPrefs(): CommentPrefs {
  if (typeof window === "undefined") return DEFAULT_COMMENT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COMMENT_PREFS;
    const p = JSON.parse(raw);
    return {
      sectionHeaders: Boolean(p.sectionHeaders),
      variableMappings: Boolean(p.variableMappings),
      logicExplanations: Boolean(p.logicExplanations),
      originalStlLines: Boolean(p.originalStlLines),
    };
  } catch {
    return DEFAULT_COMMENT_PREFS;
  }
}

export function saveCommentPrefs(prefs: CommentPrefs) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
}

export function commentsEnabled(prefs: CommentPrefs): boolean {
  return Boolean(
    prefs.sectionHeaders ||
      prefs.variableMappings ||
      prefs.logicExplanations ||
      prefs.originalStlLines
  );
}

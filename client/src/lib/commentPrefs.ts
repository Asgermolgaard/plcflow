export type CommentPrefs = {
  sectionHeaders: boolean;        // H: // ---
  logicExplanations: boolean;     // ?: // WHY:
  warningsAssumptions: boolean;   // !: // WARN: and // ASSUME:
  originalStlLines: boolean;      // S: // STL:
};

export const DEFAULT_COMMENT_PREFS: CommentPrefs = {
  sectionHeaders: false,
  logicExplanations: false,
  warningsAssumptions: false,
  originalStlLines: false,
};

const STORAGE_KEY = "plcflow_comment_prefs_v3";

export function loadCommentPrefs(): CommentPrefs {
  if (typeof window === "undefined") return DEFAULT_COMMENT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COMMENT_PREFS;
    const p = JSON.parse(raw);
    return {
      sectionHeaders: Boolean(p.sectionHeaders),
      logicExplanations: Boolean(p.logicExplanations),
      warningsAssumptions: Boolean(p.warningsAssumptions),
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
      prefs.logicExplanations ||
      prefs.warningsAssumptions ||
      prefs.originalStlLines
  );
}

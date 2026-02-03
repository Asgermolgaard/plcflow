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

export function commentsEnabled(prefs: CommentPrefs): boolean {
  return Boolean(
    prefs.sectionHeaders ||
      prefs.logicExplanations ||
      prefs.warningsAssumptions ||
      prefs.originalStlLines
  );
}

export function parseCommentPrefs(input: unknown): CommentPrefs {
  if (!input || typeof input !== "object") {
    return DEFAULT_COMMENT_PREFS;
  }
  const obj = input as Record<string, unknown>;
  return {
    sectionHeaders: Boolean(obj.sectionHeaders),
    logicExplanations: Boolean(obj.logicExplanations),
    warningsAssumptions: Boolean(obj.warningsAssumptions),
    originalStlLines: Boolean(obj.originalStlLines),
  };
}

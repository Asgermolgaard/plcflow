export type CommentPrefs = {
  sectionHeaders: boolean;
  variableMappings: boolean;
  logicExplanations: boolean;
  originalStlLines: boolean;
};

export const DEFAULT_COMMENT_PREFS: CommentPrefs = {
  sectionHeaders: false,
  variableMappings: false,
  logicExplanations: false,
  originalStlLines: false,
};

export function commentsEnabled(prefs: CommentPrefs): boolean {
  return Boolean(
    prefs.sectionHeaders ||
      prefs.variableMappings ||
      prefs.logicExplanations ||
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
    variableMappings: Boolean(obj.variableMappings),
    logicExplanations: Boolean(obj.logicExplanations),
    originalStlLines: Boolean(obj.originalStlLines),
  };
}

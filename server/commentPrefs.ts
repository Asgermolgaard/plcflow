export type CommentDensity = "minimal" | "normal" | "verbose";

export type CommentPrefs = {
  enabled: boolean;
  advancedOpen: boolean;
  density: CommentDensity;

  headers: boolean;
  mappings: boolean;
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

export function parseCommentPrefs(input: unknown): CommentPrefs {
  if (!input || typeof input !== "object") return DEFAULT_COMMENT_PREFS;
  const parsed = input as Record<string, unknown>;

  return {
    ...DEFAULT_COMMENT_PREFS,
    enabled: Boolean(parsed.enabled),
    advancedOpen: Boolean(parsed.advancedOpen),
    density: (["minimal", "normal", "verbose"].includes(parsed.density as string) ? parsed.density as CommentDensity : "minimal"),
    headers: Boolean(parsed.headers),
    mappings: Boolean(parsed.mappings),
    explanations: Boolean(parsed.explanations),
    originalStl: Boolean(parsed.originalStl),
  };
}

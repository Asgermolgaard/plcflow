import type { CommentPrefs } from "./commentPrefs";

export type PromptContext = {
  isPrimitive: boolean;        // true for your "primitive translation" mode
  hasDataStructure: boolean;   // true in flow 2/3 when DS exists/is used
};

function densityLimits(density: CommentPrefs["density"]) {
  switch (density) {
    case "verbose": return { perSection: 4 };
    case "normal": return { perSection: 2 };
    default: return { perSection: 1 };
  }
}

export function buildOutputInstructionsBlock(prefs: CommentPrefs, ctx: PromptContext): string {
  // HARD RULE: If comments disabled => NO COMMENTS, NO EXCEPTIONS.
  if (!prefs.enabled) {
    return [
      "OUTPUT_MODE: SILENT",
      "- ABSOLUTE SILENCE: You are FORBIDDEN from writing any comments (no //, no (* *)).",
      "- Provide ONLY raw SCL code. No markdown. No explanations. No warnings.",
      "- Do not output any non-code text.",
    ].join("\n");
  }

  // In primitive mode or without DS, mappings are not allowed
  const allowMappings = Boolean(prefs.mappings && ctx.hasDataStructure && !ctx.isPrimitive);

  const limits = densityLimits(prefs.density);

  const enabledPrefixes: string[] = [];
  if (prefs.headers) enabledPrefixes.push("// ---");
  if (allowMappings) enabledPrefixes.push("// MAP:");
  if (prefs.explanations) enabledPrefixes.push("// WHY:");
  if (prefs.originalStl) enabledPrefixes.push("// STL:");

  // If user enables comments but selects nothing, we still allow headers by default via DEFAULT prefs,
  // but this keeps the system consistent.
  const prefixList = enabledPrefixes.length
    ? enabledPrefixes.map(p => `- ${p}`).join("\n")
    : "- (none)";

  return [
    "OUTPUT_MODE: COMMENTING",
    "- Provide ONLY raw SCL code. No markdown. No explanations outside of code comments.",
    "- All comments must be SCL-safe and use ONLY '//' comments.",
    "- Comments must be on their OWN LINE (no inline trailing comments).",
    "- FORBIDDEN: any comment line that does not start with an allowed prefix exactly.",
    "",
    "ALLOWED_COMMENT_PREFIXES (ONLY THESE):",
    prefixList,
    "",
    "COMMENT_LIMITS:",
    `- density: ${prefs.density}`,
    `- max ${limits.perSection} comment line(s) per logical section`,
    "- // WHY: max 80 chars",
    "- // STL: single line max 100 chars; truncate with '...'",
    "",
    "CLEANUP:",
    "- Do not output any other comments.",
    "- If a prefix is not enabled above, DO NOT use it.",
    "- If mappings are not allowed (primitive/no-DS), DO NOT emit // MAP: lines.",
  ].join("\n");
}

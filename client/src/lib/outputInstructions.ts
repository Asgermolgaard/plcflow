import type { CommentPrefs } from "./commentPrefs";
import { commentsEnabled } from "./commentPrefs";

export type PromptContext = {
  isPrimitive: boolean;
  hasDataStructure: boolean;
};

export function buildOutputInstructionsBlock(prefs: CommentPrefs, ctx: PromptContext): string {
  if (!commentsEnabled(prefs)) {
    return [
      "OUTPUT_MODE: SILENT",
      "- ABSOLUTE SILENCE: You are FORBIDDEN from writing any comments (no //, no (* *)).",
      "- Provide ONLY raw SCL code. No markdown. No explanations. No warnings.",
      "- Do not output any non-code text.",
    ].join("\n");
  }

  const allowedPrefixes: string[] = [];
  if (prefs.sectionHeaders) allowedPrefixes.push("// ---");
  if (prefs.logicExplanations) allowedPrefixes.push("// WHY:");
  if (prefs.warningsAssumptions) allowedPrefixes.push("// WARN:", "// ASSUME:");
  if (prefs.originalStlLines) allowedPrefixes.push("// STL:");

  const prefixList = allowedPrefixes.map((p) => `- ${p}`).join("\n");

  const lines = [
    "OUTPUT_MODE: COMMENTING (NORMAL)",
    "- Provide ONLY raw SCL code. No markdown. No explanations outside of code comments.",
    "- All comments must use ONLY '//' comments.",
    "- Comments must be on their OWN LINE (no inline trailing comments).",
    "- FORBIDDEN: any comment line that does not start with an allowed prefix exactly.",
    "",
    "ALLOWED_COMMENT_PREFIXES (ONLY THESE):",
    prefixList || "- (none)",
    "",
    "COMMENT_LIMITS (NORMAL):",
    "- Max 2 comment lines per logical section.",
    "- // WHY: max 80 chars.",
    "- // STL: single line max 100 chars; truncate with '...'.",
  ];

  if (prefs.warningsAssumptions) {
    lines.push(
      "",
      "WARN/ASSUME PLACEMENT:",
      "- // WARN: and // ASSUME: comments must come from the provided issues[] array.",
      "- Do NOT invent new warnings or assumptions.",
      "- Place each WARN/ASSUME immediately ABOVE the SCL line/block it refers to.",
      "- No top-of-file warning headers. No inline trailing comments."
    );
  }

  lines.push("", "CLEANUP:", "- Do not output any other comments.");

  return lines.join("\n");
}

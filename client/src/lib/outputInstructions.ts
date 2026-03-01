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
      "",
      "BLOCK_HEADER_FORMAT (CRITICAL):",
      "- If the STL source contains a recognizable block header, translate it into the SCL header.",
      "- Preserve the meaning of the header fields (such as block type, block name/number, TITLE, and VERSION), but normalize the syntax into consistent SCL format.",
      "- If the STL header is malformed or partially broken, make a conservative best-effort repair and keep the fields whose meaning is still clear.",
      "- Do NOT blindly copy the STL header unchanged.",
      "- Do NOT add extra metadata by default (for example VAR_EXTERNAL or { S7_Optimized_Access := 'TRUE' }) unless explicitly required by the source or prompt rules.",
      "- The translated block should follow this outer structure:",
      "  FUNCTION / FUNCTION_BLOCK / ORGANIZATION_BLOCK",
      "  TITLE =",
      "  VERSION : 0.1",
      "  [optional declarations only if needed]",
      "  BEGIN",
      "      ...",
      "  END_FUNCTION / END_FUNCTION_BLOCK / END_ORGANIZATION_BLOCK",
    ].join("\n");
  }

  const allowedPrefixes: string[] = [];
  if (prefs.sectionHeaders) allowedPrefixes.push("// ---");
  if (prefs.logicExplanations) allowedPrefixes.push("// WHY:");
  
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

  lines.push(
    "",
    "BLOCK_HEADER_FORMAT (CRITICAL):",
    "- If the STL source contains a recognizable block header, translate it into the SCL header.",
    "- Preserve the meaning of the header fields (such as block type, block name/number, TITLE, and VERSION), but normalize the syntax into consistent SCL format.",
    "- If the STL header is malformed or partially broken, make a conservative best-effort repair and keep the fields whose meaning is still clear.",
    "- Do NOT blindly copy the STL header unchanged.",
    "- Do NOT add extra metadata by default (for example VAR_EXTERNAL or { S7_Optimized_Access := 'TRUE' }) unless explicitly required by the source or prompt rules.",
    "- The translated block should follow this outer structure:",
    "  FUNCTION / FUNCTION_BLOCK / ORGANIZATION_BLOCK",
    "  TITLE =",
    "  VERSION : 0.1",
    "  [optional declarations only if needed]",
    "  BEGIN",
    "      ...",
    "  END_FUNCTION / END_FUNCTION_BLOCK / END_ORGANIZATION_BLOCK",
  );

  lines.push("", "CLEANUP:", "- Do not output any other comments.");

  return lines.join("\n");
}

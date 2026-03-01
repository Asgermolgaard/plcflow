import type { CommentPrefs } from "./commentPrefs";
import { commentsEnabled } from "./commentPrefs";

export type PromptContext = {
  isPrimitive: boolean;
  hasDataStructure: boolean;
};

export function buildOutputInstructionsBlock(prefs: CommentPrefs, _ctx: PromptContext): string {
  if (!commentsEnabled(prefs)) {
    return [
      "**OUTPUT INSTRUCTIONS (STRICT SILENCE):**",
      "",
      "1.  **VISUAL CONSTRAINTS (MANDATORY):**",
      "    * **ABSOLUTE SILENCE:** You are FORBIDDEN from writing any comments (no `//`, no `(* *)`).",
      "    * **PURE CODE:** Provide ONLY the raw SCL code. Do not wrap it in markdown text.",
      "",
      "2.  **BLOCK HEADER / OUTPUT FORMAT (CRITICAL):**",
      "    * If the STL source contains a recognizable block header, translate it into the SCL header.",
      "    * Preserve the meaning of the header fields (such as block type, block name/number, `TITLE`, and `VERSION`), but normalize the syntax into consistent SCL format.",
      "    * If the STL header is malformed or partially broken, make a conservative best-effort repair and keep the fields whose meaning is still clear.",
      "    * Do **NOT** blindly copy the STL header unchanged.",
      "    * Do **NOT** add extra metadata by default (for example `VAR_EXTERNAL` or `{ S7_Optimized_Access := 'TRUE' }`) unless explicitly required by the source or prompt rules.",
      "    * The translated block should follow this outer structure:",
      "      `FUNCTION / FUNCTION_BLOCK / ORGANIZATION_BLOCK`",
      "      `TITLE =`",
      "      `VERSION : 0.1`",
      "      `[optional declarations only if needed]`",
      "      `BEGIN`",
      "      `    ...`",
      "      `END_FUNCTION / END_FUNCTION_BLOCK / END_ORGANIZATION_BLOCK`",
      "",
      "3.  **LOGIC CONSTRAINTS (INTERNAL CHECK):**",
      "    * **Timers:** You must internally verify that NO IEC timer FB call is wrapped inside an `IF` statement. Logic must be passed to the `IN` parameter.",
      "    * **Math:** You must mentally flatten all ACCU operations into clean algebraic equations `(...)`.",
      "    * **Casts:** Verify there are no identity casts anywhere in the output.",
      "",
      "4.  **FINAL OUTPUT:**",
      "    * Provide ONLY the raw SCL code based on these rules. Nothing else.",
    ].join("\n");
  }

  const allowedPrefixes: string[] = [];
  if (prefs.sectionHeaders) allowedPrefixes.push("// ---");
  if (prefs.logicExplanations) allowedPrefixes.push("// WHY:");
  
  if (prefs.originalStlLines) allowedPrefixes.push("// STL:");

  const prefixList = allowedPrefixes.map((p) => `    - \`${p}\``).join("\n");

  const enabledCount = [prefs.sectionHeaders, prefs.logicExplanations, prefs.originalStlLines].filter(Boolean).length;

  const lines = [
    "**OUTPUT INSTRUCTIONS (COMMENTING MODE):**",
    "",
    "1.  **VISUAL CONSTRAINTS (MANDATORY):**",
    "    * Provide ONLY raw SCL code. No markdown. No explanations outside of code comments.",
    "    * All comments must use ONLY `//` comments (no `(* *)`).",
    "    * Comments must be on their OWN LINE (no inline trailing comments).",
    "    * **FORBIDDEN:** any comment line that does not start with an allowed prefix exactly.",
    "",
    "2.  **ALLOWED COMMENT PREFIXES (ONLY THESE):**",
    prefixList || "    - (none)",
    "",
  ];

  if (enabledCount > 1) {
    lines.push(
      "    **CRITICAL: The user has enabled ALL of the above comment types. You MUST use EVERY listed prefix type at least once in your output. Do NOT skip any enabled comment type. Missing any enabled type is a failure.**",
      "",
    );
  }

  let sectionNum = 3;

  lines.push(`${sectionNum}.  **REQUIRED COMMENT USAGE (per type):**`);

  if (prefs.sectionHeaders) {
    lines.push(
      "    * `// ---` **REQUIRED**: Add a section header comment before each logical section/network. At least 1 per major code block. Format: `// --- Section description`.",
    );
  }
  if (prefs.logicExplanations) {
    lines.push(
      "    * `// WHY:` **REQUIRED**: Add a logic explanation comment for non-obvious operations, conversions, or conditions. At least 1 per section where logic is not self-evident. Max 80 chars per line, max 2 per section.",
    );
  }
  if (prefs.originalStlLines) {
    lines.push(
      "    * `// STL:` **REQUIRED**: Add the original STL instruction(s) as context above the corresponding SCL line(s). At least 1 per translated block. Max 100 chars, truncate with `...`.",
    );
  }

  sectionNum++;

  lines.push(
    "",
    `${sectionNum}.  **BLOCK HEADER / OUTPUT FORMAT (CRITICAL):**`,
    "    * If the STL source contains a recognizable block header, translate it into the SCL header.",
    "    * Preserve the meaning of the header fields (such as block type, block name/number, `TITLE`, and `VERSION`), but normalize the syntax into consistent SCL format.",
    "    * If the STL header is malformed or partially broken, make a conservative best-effort repair and keep the fields whose meaning is still clear.",
    "    * Do **NOT** blindly copy the STL header unchanged.",
    "    * Do **NOT** add extra metadata by default (for example `VAR_EXTERNAL` or `{ S7_Optimized_Access := 'TRUE' }`) unless explicitly required by the source or prompt rules.",
    "    * The translated block should follow this outer structure:",
    "      `FUNCTION / FUNCTION_BLOCK / ORGANIZATION_BLOCK`",
    "      `TITLE =`",
    "      `VERSION : 0.1`",
    "      `[optional declarations only if needed]`",
    "      `BEGIN`",
    "      `    ...`",
    "      `END_FUNCTION / END_FUNCTION_BLOCK / END_ORGANIZATION_BLOCK`",
  );
  sectionNum++;

  lines.push(
    "",
    `${sectionNum}.  **LOGIC CONSTRAINTS (INTERNAL CHECK):**`,
    "    * **Timers:** No IEC timer FB call inside an `IF` statement. Pass logic to `IN`.",
    "    * **Math:** Flatten all ACCU operations into clean algebraic equations.",
    "    * **Casts:** No identity casts anywhere.",
  );
  sectionNum++;

  lines.push(
    "",
    `${sectionNum}.  **FINAL OUTPUT:**`,
    "    * Provide ONLY the raw SCL code with all required comment types included. Nothing else."
  );

  return lines.join("\n");
}

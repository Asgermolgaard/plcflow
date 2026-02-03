import type { CommentPrefs } from "./commentPrefs";
import { commentsEnabled } from "./commentPrefs";

export type PromptContext = {
  isPrimitive: boolean;
  hasDataStructure: boolean;
};

export function buildOutputInstructionsBlock(prefs: CommentPrefs, ctx: PromptContext): string {
  if (!commentsEnabled(prefs)) {
    return [
      "**OUTPUT INSTRUCTIONS (STRICT SILENCE):**",
      "",
      "1.  **VISUAL CONSTRAINTS (MANDATORY):**",
      "    * **ABSOLUTE SILENCE:** You are FORBIDDEN from writing any comments (no `//`, no `(* *)`).",
      "    * **PURE CODE:** Provide ONLY the raw SCL code. Do not wrap it in markdown text.",
      "",
      "2.  **LOGIC CONSTRAINTS (INTERNAL CHECK):**",
      "    * **Timers:** You must internally verify that NO IEC timer FB call is wrapped inside an `IF` statement. Logic must be passed to the `IN` parameter.",
      "    * **Math:** You must mentally flatten all ACCU operations into clean algebraic equations `(...)`.",
      "    * **Casts:** Verify there are no identity casts anywhere in the output.",
      "",
      "3.  **FINAL OUTPUT:**",
      "    * Provide ONLY the raw SCL code based on these rules. Nothing else.",
    ].join("\n");
  }

  const allowMappings = Boolean(prefs.variableMappings && ctx.hasDataStructure && !ctx.isPrimitive);

  const allowedPrefixes: string[] = [];
  if (prefs.sectionHeaders) allowedPrefixes.push("// ---");
  if (allowMappings) allowedPrefixes.push("// MAP:");
  if (prefs.logicExplanations) allowedPrefixes.push("// WHY:");
  if (prefs.originalStlLines) allowedPrefixes.push("// STL:");

  const prefixList = allowedPrefixes.map((p) => `    - \`${p}\``).join("\n");

  return [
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
    "3.  **COMMENT GUIDELINES:**",
    "    * `// ---` for section headers (max 1 per logical section).",
    "    * `// MAP:` for variable mappings like `// MAP: I0.0 -> Start_Button` (max 1 per mapping).",
    "    * `// WHY:` for short logic explanations (max 80 chars, max 2 per section).",
    "    * `// STL:` for original STL context (max 100 chars, truncate with `...`).",
    "",
    "4.  **LOGIC CONSTRAINTS (INTERNAL CHECK):**",
    "    * **Timers:** No IEC timer FB call inside an `IF` statement. Pass logic to `IN`.",
    "    * **Math:** Flatten all ACCU operations into clean algebraic equations.",
    "    * **Casts:** No identity casts anywhere.",
    "",
    "5.  **FINAL OUTPUT:**",
    "    * Provide ONLY the raw SCL code with allowed comments. Nothing else.",
  ].join("\n");
}

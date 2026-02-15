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
      "2.  **LOGIC CONSTRAINTS (INTERNAL CHECK):**",
      "    * **Timers:** You must internally verify that NO IEC timer FB call is wrapped inside an `IF` statement. Logic must be passed to the `IN` parameter.",
      "    * **Math:** You must mentally flatten all ACCU operations into clean algebraic equations `(...)`.",
      "    * **Casts:** Verify there are no identity casts anywhere in the output.",
      "",
      "3.  **FINAL OUTPUT:**",
      "    * Provide ONLY the raw SCL code based on these rules. Nothing else.",
    ].join("\n");
  }

  const allowedPrefixes: string[] = [];
  if (prefs.sectionHeaders) allowedPrefixes.push("// ---");
  if (prefs.logicExplanations) allowedPrefixes.push("// WHY:");
  if (prefs.warningsAssumptions) {
    allowedPrefixes.push("// WARN:");
    allowedPrefixes.push("// ASSUME:");
  }
  if (prefs.originalStlLines) allowedPrefixes.push("// STL:");

  const prefixList = allowedPrefixes.map((p) => `    - \`${p}\``).join("\n");

  const enabledCount = [prefs.sectionHeaders, prefs.logicExplanations, prefs.warningsAssumptions, prefs.originalStlLines].filter(Boolean).length;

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

  if (prefs.warningsAssumptions) {
    lines.push(
      "",
      `${sectionNum}.  **WARN/ASSUME PLACEMENT:**`,
      "",
      "    **When `issues[]` is non-empty (analyzer-driven):**",
      "    * Place every item from `issues[]` as a `// WARN:` or `// ASSUME:` comment — do NOT skip, reword, merge, or split them.",
      "    * Place each immediately ABOVE the exact SCL line/block it refers to.",
      "    * In addition, you MAY add your own `// WARN:` / `// ASSUME:` comments if you spot something reasonable based on the STL→SCL translation, symbol table, and DB context.",
      "",
      "    **When `issues[]` is empty (model-driven fallback):**",
      "    * You MAY add `// WARN:` / `// ASSUME:` comments based on what you observe in the STL→SCL translation, symbol table, and DB context — if it is reasonable to do so.",
      "",
      "    **General rules (always apply):**",
      "    * Use `// WARN:` only for unsafe/unknown/invalidating conditions (cannot be proven correct).",
      "    * Use `// ASSUME:` for reasonable engineering defaults (translation is valid but depends on an assumption).",
      "    * Place each `// WARN:` / `// ASSUME:` immediately ABOVE the SCL line/block it refers to.",
      "    * No top-of-file warning headers. No inline trailing comments.",
      "    * Max 120 chars per `// WARN:` / `// ASSUME:` comment."
    );
    sectionNum++;
  }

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

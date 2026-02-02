import type { CommentPrefs } from "./commentPrefs";
import type { PromptContext } from "./outputInstructions";

function extractFromCodeFence(text: string): string {
  // If model returns ```...``` extract inside the first fence
  const fenceMatch = text.match(/```(?:\w+)?\s*([\s\S]*?)\s*```/);
  if (fenceMatch?.[1]) return fenceMatch[1];
  return text;
}

// Remove inline // comments, but only when // occurs outside single-quoted strings.
// Siemens SCL uses single quotes often (e.g., attributes). This is a pragmatic parser.
function stripInlineCommentOutsideQuotes(line: string): string {
  let inQuote = false;
  for (let i = 0; i < line.length - 1; i++) {
    const ch = line[i];
    const next = line[i + 1];

    // toggle quote state on single quote, with simple handling for doubled '' escaping
    if (ch === "'") {
      if (next === "'") { // escaped quote
        i++; // skip the next quote too
        continue;
      }
      inQuote = !inQuote;
      continue;
    }

    if (!inQuote && ch === "/" && next === "/") {
      return line.slice(0, i).rstrip?.() ?? line.slice(0, i).trimEnd();
    }
  }
  return line;
}

function isCommentOnly(line: string): boolean {
  return line.trimStart().startsWith("//");
}

function startsWithAllowedPrefix(line: string, allowedPrefixes: string[]): boolean {
  const trimmed = line.trimStart();
  return allowedPrefixes.some(p => trimmed.startsWith(p));
}

export function sanitizeSclOutput(
  raw: string,
  prefs: CommentPrefs,
  ctx: PromptContext
): string {
  let text = extractFromCodeFence(raw).trim();

  // Normalize line endings to \n for processing, then output \r\n
  const lines = text.split(/\r?\n/);

  // Determine allowed prefixes in comment mode
  const allowMappings = Boolean(prefs.mappings && ctx.hasDataStructure && !ctx.isPrimitive);

  const allowedPrefixes: string[] = [];
  if (prefs.enabled) {
    if (prefs.headers) allowedPrefixes.push("// ---");
    if (allowMappings) allowedPrefixes.push("// MAP:");
    if (prefs.explanations) allowedPrefixes.push("// WHY:");
    if (prefs.originalStl) allowedPrefixes.push("// STL:");
  }

  const out: string[] = [];

  for (const originalLine of lines) {
    // Always strip inline comments (we forbid inline even in comment mode)
    const noInline = stripInlineCommentOutsideQuotes(originalLine);

    if (!prefs.enabled) {
      // SILENT MODE: remove comment-only lines and inline comments entirely
      if (!isCommentOnly(noInline)) {
        // Keep non-empty lines; allow empty lines for readability if you want
        out.push(noInline);
      }
      continue;
    }

    // COMMENT MODE:
    // - keep non-comment lines (after inline stripping)
    // - keep comment-only lines only if allowed prefix
    if (!isCommentOnly(originalLine)) {
      out.push(noInline);
      continue;
    }

    // Comment-only line:
    if (startsWithAllowedPrefix(originalLine, allowedPrefixes)) {
      // Keep it (but also remove any accidental inline comment chaining)
      out.push(originalLine.trimEnd());
    }
  }

  // Remove leading/trailing blank lines produced by stripping
  const joined = out.join("\n").replace(/^\s*\n+/, "").replace(/\n+\s*$/, "");

  return joined.split(/\r?\n/).join("\r\n");
}

import type { CommentPrefs } from "./commentPrefs";
import type { PromptContext } from "./outputInstructions";

function extractFromCodeFence(text: string): string {
  const fenceMatch = text.match(/```(?:\w+)?\s*([\s\S]*?)\s*```/);
  if (fenceMatch?.[1]) return fenceMatch[1];
  return text;
}

function stripInlineCommentOutsideQuotes(line: string): string {
  let inQuote = false;
  for (let i = 0; i < line.length - 1; i++) {
    const ch = line[i];
    const next = line[i + 1];

    if (ch === "'") {
      if (next === "'") {
        i++;
        continue;
      }
      inQuote = !inQuote;
      continue;
    }

    if (!inQuote && ch === "/" && next === "/") {
      return line.slice(0, i).trimEnd();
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

  const lines = text.split(/\r?\n/);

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
    const noInline = stripInlineCommentOutsideQuotes(originalLine);

    if (!prefs.enabled) {
      if (!isCommentOnly(noInline)) {
        out.push(noInline);
      }
      continue;
    }

    if (!isCommentOnly(originalLine)) {
      out.push(noInline);
      continue;
    }

    if (startsWithAllowedPrefix(originalLine, allowedPrefixes)) {
      out.push(originalLine.trimEnd());
    }
  }

  const joined = out.join("\n").replace(/^\s*\n+/, "").replace(/\n+\s*$/, "");

  return joined.split(/\r?\n/).join("\r\n");
}

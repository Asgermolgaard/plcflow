import type { CommentPrefs } from "./commentPrefs";
import { commentsEnabled } from "./commentPrefs";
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
      if (next === "'") { i++; continue; }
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

function startsWithAllowedPrefix(line: string, allowed: string[]): boolean {
  const t = line.trimStart();
  return allowed.some((p) => t.startsWith(p));
}

export function sanitizeSclOutput(raw: string, prefs: CommentPrefs, ctx: PromptContext): string {
  let text = extractFromCodeFence(raw).trim();
  const lines = text.split(/\r?\n/);

  const enabled = commentsEnabled(prefs);

  const allowMappings = Boolean(prefs.variableMappings && ctx.hasDataStructure && !ctx.isPrimitive);

  const allowedPrefixes: string[] = [];
  if (enabled) {
    if (prefs.sectionHeaders) allowedPrefixes.push("// ---");
    if (allowMappings) allowedPrefixes.push("// MAP:");
    if (prefs.logicExplanations) allowedPrefixes.push("// WHY:");
    if (prefs.originalStlLines) allowedPrefixes.push("// STL:");
  }

  const out: string[] = [];

  for (const line of lines) {
    const noInline = stripInlineCommentOutsideQuotes(line);

    if (!enabled) {
      if (!isCommentOnly(noInline)) out.push(noInline);
      continue;
    }

    if (!isCommentOnly(line)) {
      out.push(noInline);
      continue;
    }

    if (startsWithAllowedPrefix(line, allowedPrefixes)) {
      out.push(line.trimEnd());
    }
  }

  const joined = out.join("\n").replace(/^\s*\n+/, "").replace(/\n+\s*$/, "");
  return joined.split(/\r?\n/).join("\r\n");
}

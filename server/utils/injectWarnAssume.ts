interface IssueAnchor {
  type: "timer" | "counter" | "db_address" | "stl_label" | "stl_line_contains" | "memory" | "input" | "output" | "pattern";
  value: string;
}

interface Issue {
  kind: "WARN" | "ASSUME";
  message: string;
  anchor: IssueAnchor;
}

interface AnchorSpec {
  kind: "scl_line_contains" | "regex" | "tag_ref" | "span";
  value: string;
  startLine?: number;
  endLine?: number;
}

interface SummaryAssumption {
  id: string;
  assumption: string;
  reason?: string;
  scl_anchor?: string;
  anchors?: AnchorSpec[];
}

interface SummaryWarning {
  id: string;
  warning: string;
  reason?: string;
  scl_anchor?: string;
  anchors?: AnchorSpec[];
}

interface FunctionalitySummaryInput {
  assumptions?: SummaryAssumption[];
  warnings?: SummaryWarning[];
  [key: string]: unknown;
}

const MAX_COMMENT_LENGTH = 120;

function truncateComment(comment: string): string {
  if (comment.length <= MAX_COMMENT_LENGTH) return comment;
  return comment.slice(0, MAX_COMMENT_LENGTH - 1) + "\u2026";
}

function getIndentation(line: string): string {
  const match = line.match(/^(\s*)/);
  return match ? match[1] : "";
}

function findLineByIssueAnchor(lines: string[], anchor: IssueAnchor): number {
  const val = anchor.value;
  if (!val) return -1;

  switch (anchor.type) {
    case "stl_line_contains":
    case "pattern":
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes(val)) return i;
      }
      break;

    case "timer":
    case "counter":
    case "memory":
    case "input":
    case "output":
    case "db_address":
    case "stl_label":
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes(val)) return i;
      }
      break;
  }

  return -1;
}

function findLineByAnchorSpec(lines: string[], anchors: AnchorSpec[]): number {
  for (const anchor of anchors) {
    switch (anchor.kind) {
      case "span":
        if (anchor.startLine !== undefined && anchor.startLine >= 0 && anchor.startLine < lines.length) {
          const end = Math.min(anchor.endLine ?? anchor.startLine, lines.length - 1);
          for (let i = anchor.startLine; i <= end; i++) {
            if (lines[i].trim().length > 0) return i;
          }
          return anchor.startLine;
        }
        break;

      case "scl_line_contains":
        if (anchor.value) {
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes(anchor.value)) return i;
          }
        }
        break;

      case "regex":
        if (anchor.value) {
          try {
            const re = new RegExp(anchor.value);
            for (let i = 0; i < lines.length; i++) {
              if (re.test(lines[i])) return i;
            }
          } catch {}
        }
        break;

      case "tag_ref":
        if (anchor.value) {
          for (let i = 0; i < lines.length; i++) {
            if (lines[i].includes(anchor.value)) return i;
          }
        }
        break;
    }
  }
  return -1;
}

interface Injection {
  targetLine: number;
  commentText: string;
}

function extractCommentCore(text: string): string {
  let t = text.trimStart();
  if (t.startsWith("// WARN:")) t = t.slice(8);
  else if (t.startsWith("// ASSUME:")) t = t.slice(10);
  else return t;
  t = t.trimStart();
  if (t.startsWith("(summary)")) t = t.slice(9);
  return t.trimStart().toLowerCase();
}

function isWarnAssumeLine(line: string): boolean {
  const t = line.trimStart();
  return t.startsWith("// WARN:") || t.startsWith("// ASSUME:");
}

export function injectWarnAssumeComments(
  finalSclCode: string,
  issues: Issue[],
  summary: FunctionalitySummaryInput | null | undefined,
): string {
  if ((!issues || issues.length === 0) && !summary) return finalSclCode;

  const lines = finalSclCode.split(/\r?\n/);

  const existingCores = new Set<string>();
  for (const line of lines) {
    if (isWarnAssumeLine(line)) {
      existingCores.add(extractCommentCore(line));
    }
  }

  const injections: Injection[] = [];

  for (const issue of issues || []) {
    const lineIdx = findLineByIssueAnchor(lines, issue.anchor);
    if (lineIdx < 0) continue;

    const prefix = issue.kind === "WARN" ? "// WARN: " : "// ASSUME: ";
    const commentText = truncateComment(prefix + issue.message);

    if (existingCores.has(extractCommentCore(commentText))) continue;

    injections.push({ targetLine: lineIdx, commentText });
  }

  if (summary) {
    const summaryAssumptions = Array.isArray(summary.assumptions) ? summary.assumptions : [];
    for (const a of summaryAssumptions) {
      if (!a.anchors || a.anchors.length === 0) continue;
      const lineIdx = findLineByAnchorSpec(lines, a.anchors);
      if (lineIdx < 0) continue;

      const commentText = truncateComment(`// ASSUME: (summary) ${a.assumption}`);

      if (existingCores.has(extractCommentCore(commentText))) continue;

      injections.push({ targetLine: lineIdx, commentText });
    }

    const summaryWarnings = Array.isArray(summary.warnings) ? summary.warnings : [];
    for (const w of summaryWarnings) {
      if (!w.anchors || w.anchors.length === 0) continue;
      const lineIdx = findLineByAnchorSpec(lines, w.anchors);
      if (lineIdx < 0) continue;

      const commentText = truncateComment(`// WARN: (summary) ${w.warning}`);

      if (existingCores.has(extractCommentCore(commentText))) continue;

      injections.push({ targetLine: lineIdx, commentText });
    }
  }

  if (injections.length === 0) return finalSclCode;

  injections.sort((a, b) => a.targetLine - b.targetLine);

  const insertedByLine = new Map<number, Set<string>>();
  const result: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const injectionsForLine = injections.filter(inj => inj.targetLine === i);

    for (const inj of injectionsForLine) {
      if (!insertedByLine.has(i)) insertedByLine.set(i, new Set());
      const set = insertedByLine.get(i)!;

      if (set.has(inj.commentText)) continue;

      const existingAbove = result.length > 0 ? result[result.length - 1] : "";
      if (existingAbove.trimStart() === inj.commentText.trimStart()) continue;

      const injCore = extractCommentCore(inj.commentText);
      const aboveCore = extractCommentCore(existingAbove);
      if (injCore === aboveCore && isWarnAssumeLine(existingAbove)) continue;

      const indent = getIndentation(lines[i]);
      result.push(indent + inj.commentText.trimStart());
      set.add(inj.commentText);
    }

    result.push(lines[i]);
  }

  return result.join("\r\n");
}

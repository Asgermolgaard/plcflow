export type Severity = "ERROR" | "WARN";

export type VerificationIssue = {
  code: string;
  severity: Severity;
  message: string;
  line_start: number;
  line_end: number;
  suggested_fix?: string;
};

export type VerifyOptions = {
  allowComments: boolean;          // false => absolutely no // or (* *)
  inputNames?: string[];           // e.g. ["StartBtn"] (named mode)
  inputAddresses?: string[];       // e.g. ["%I0.0", "%I0.1"] (primitive mode)
  timerStrict?: boolean;           // true => enforce timer call not in IF, no VAR_TEMP timers, etc.
  symbolTypes?: Record<string, string>;  // address/name → type (user-chosen types take precedence)
};

export type VerifyResult = {
  ok: boolean;
  errors: VerificationIssue[];
  warnings: VerificationIssue[];
};

// ---------- helpers ----------

function normalizeNewlines(s: string) {
  return s.replace(/\r\n/g, "\n");
}

function stripBlockCommentsKeepLines(input: string): string {
  // Removes (* ... *) across lines, preserving line breaks count.
  const s = normalizeNewlines(input);
  let out = "";
  let i = 0;
  let inBlock = false;

  while (i < s.length) {
    const two = s.slice(i, i + 2);

    if (!inBlock && two === "(*") {
      inBlock = true;
      out += "  ";
      i += 2;
      continue;
    }
    if (inBlock && two === "*)") {
      inBlock = false;
      out += "  ";
      i += 2;
      continue;
    }

    const ch = s[i];

    if (inBlock) {
      // preserve newlines, blank everything else
      out += ch === "\n" ? "\n" : " ";
    } else {
      out += ch;
    }
    i++;
  }
  return out;
}

function stripLineComments(line: string): string {
  const idx = line.indexOf("//");
  return idx >= 0 ? line.slice(0, idx) : line;
}

function stripStringLiterals(line: string): string {
  // Replace "...." with "" to avoid keywords inside strings messing with parsing.
  // Not a perfect parser, but good enough for our checks.
  return line.replace(/"([^"\\]|\\.)*"/g, '""');
}

function getLinesPreservingIndices(code: string): { raw: string[]; scan: string[] } {
  const normalized = normalizeNewlines(code);
  const noBlock = stripBlockCommentsKeepLines(normalized);
  const raw = normalized.split("\n");
  const scan = noBlock.split("\n").map(l => stripStringLiterals(stripLineComments(l)));
  return { raw, scan };
}

function isLikelyStlLine(lineScan: string): boolean {
  // STL mnemonics at line start with big spacing are strong signal.
  // Example: "A     I 0.0", "L     MW 10", "JCN label"
  return /^\s*(A|AN|O|ON|X|XN|L|T|JU|JC|JCN|JNB|JB)\s{2,}/i.test(lineScan.trimEnd());
}

function extractLhsAssignment(lineScan: string): string | null {
  // capture LHS of ":=" at beginning-ish of statement
  // e.g. "DB10_Control.RunLatch := StartBtn;"
  const m = /^\s*([A-Za-z_%#][A-Za-z0-9_%#\.\[\]]*)\s*:=/.exec(lineScan);
  return m ? m[1] : null;
}

function isSelfAssignment(lineScan: string): boolean {
  const m = /^\s*([A-Za-z_%#][A-Za-z0-9_%#\.\[\]]*)\s*:=\s*\1\s*;\s*$/.exec(lineScan.trim());
  return !!m;
}

function buildInputSet(opts: VerifyOptions): Set<string> {
  const s = new Set<string>();
  (opts.inputNames ?? []).forEach(v => s.add(v));
  (opts.inputAddresses ?? []).forEach(v => s.add(v));
  return s;
}

type VarSection = "NONE" | "VAR" | "VAR_TEMP" | "VAR_STAT" | "VAR_INPUT" | "VAR_OUTPUT" | "VAR_IN_OUT";

function detectVarSectionStart(lineScan: string): VarSection | null {
  const t = lineScan.trim().toUpperCase();
  if (t === "VAR") return "VAR";
  if (t === "VAR_TEMP") return "VAR_TEMP";
  if (t === "VAR_STAT") return "VAR_STAT";
  if (t === "VAR_INPUT") return "VAR_INPUT";
  if (t === "VAR_OUTPUT") return "VAR_OUTPUT";
  if (t === "VAR_IN_OUT") return "VAR_IN_OUT";
  // Reject VAR STATIC (forbidden by your rules)
  if (/^\s*VAR\s+STATIC\b/i.test(lineScan)) return "VAR"; // treat as VAR but we'll flag separately
  return null;
}

function isEndVar(lineScan: string): boolean {
  return /^\s*END_VAR\b/i.test(lineScan.trim());
}

function parseTimerInstances(linesScan: string[]): {
  timerNames: Set<string>;
  timersInVarTemp: Set<string>;
  hasVarStatic: boolean;
} {
  let section: VarSection = "NONE";
  const timerNames = new Set<string>();
  const timersInVarTemp = new Set<string>();
  let hasVarStatic = false;

  for (const line of linesScan) {
    if (/^\s*VAR\s+STATIC\b/i.test(line)) hasVarStatic = true;

    const start = detectVarSectionStart(line);
    if (start) {
      section = start;
      continue;
    }
    if (isEndVar(line)) {
      section = "NONE";
      continue;
    }
    if (section === "NONE") continue;

    // Match: Name : TON;  (also TOF, TP, CTU etc if you want)
    const decl = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*:\s*(TON|TOF|TP)\b/i.exec(line);
    if (decl) {
      const name = decl[1];
      timerNames.add(name);
      if (section === "VAR_TEMP") timersInVarTemp.add(name);
    }
  }

  return { timerNames, timersInVarTemp, hasVarStatic };
}

function isTimerCallLine(lineScan: string, timerNames: Set<string>): string | null {
  // Detect: TimerName( ... );
  const timerArr = Array.from(timerNames);
  for (const tn of timerArr) {
    const re = new RegExp(`^\\s*${tn}\\s*\\(`);
    if (re.test(lineScan)) return tn;
  }
  return null;
}

function hasForbiddenTimerPropertyAssign(lineScan: string, timerNames: Set<string>): string | null {
  // Forbid: Timer.IN := ... or Timer.PT := ...
  const timerArr = Array.from(timerNames);
  for (const tn of timerArr) {
    const re = new RegExp(`\\b${tn}\\s*\\.\\s*(IN|PT)\\s*:=`, "i");
    if (re.test(lineScan)) return tn;
  }
  return null;
}

// ---------- main verifier ----------

export function verifySclDeterministic(scl: string, opts: VerifyOptions): VerifyResult {
  const errors: VerificationIssue[] = [];
  const warnings: VerificationIssue[] = [];

  const normalized = normalizeNewlines(scl);

  // 1) No markdown fences
  if (normalized.includes("```")) {
    errors.push({
      code: "MARKDOWN_FENCE",
      severity: "ERROR",
      message: "Output contains markdown fences (```), must be raw SCL only.",
      line_start: 1,
      line_end: 1,
      suggested_fix: "Remove all markdown fences and return raw SCL only.",
    });
  }

  // 2) Comment policy
  if (!opts.allowComments) {
    if (normalized.includes("//") || normalized.includes("(*") || normalized.includes("*)")) {
      errors.push({
        code: "COMMENTS_FORBIDDEN",
        severity: "ERROR",
        message: "Comments are disabled but output contains comment markers (// or (* *)).",
        line_start: 1,
        line_end: 1,
        suggested_fix: "Remove all comments. Output must contain zero comment markers.",
      });
    }
  }

  const { raw, scan } = getLinesPreservingIndices(normalized);

  // 3) STL leakage check
  for (let i = 0; i < scan.length; i++) {
    if (isLikelyStlLine(scan[i])) {
      errors.push({
        code: "STL_LEAK",
        severity: "ERROR",
        message: "Output appears to contain STL instruction lines; must be SCL only.",
        line_start: i + 1,
        line_end: i + 1,
        suggested_fix: "Remove STL mnemonics and output only valid SCL statements.",
      });
      // keep scanning; multiple leaks possible
    }
  }

  // 4) Self assignment check
  for (let i = 0; i < scan.length; i++) {
    if (isSelfAssignment(scan[i])) {
      errors.push({
        code: "SELF_ASSIGNMENT",
        severity: "ERROR",
        message: "Self-assignment detected (X := X;).",
        line_start: i + 1,
        line_end: i + 1,
        suggested_fix: "Delete this line; it has no effect and is forbidden.",
      });
    }
  }

  // 5) Assignment-to-input check
  const inputSet = buildInputSet(opts);
  if (inputSet.size > 0) {
    for (let i = 0; i < scan.length; i++) {
      const lhs = extractLhsAssignment(scan[i]);
      if (!lhs) continue;

      // direct name match
      if (inputSet.has(lhs)) {
        errors.push({
          code: "ASSIGN_TO_INPUT",
          severity: "ERROR",
          message: `Inputs are read-only but "${lhs}" is assigned.`,
          line_start: i + 1,
          line_end: i + 1,
          suggested_fix: "Flip assignment direction: write DB/memory/output from the input, never assign into an input.",
        });
        continue;
      }

      // primitive address match: %I...
      if (/^%I\d+(\.\d+)?$/i.test(lhs)) {
        errors.push({
          code: "ASSIGN_TO_INPUT",
          severity: "ERROR",
          message: `Inputs are read-only but "${lhs}" is assigned.`,
          line_start: i + 1,
          line_end: i + 1,
          suggested_fix: "Never assign to %I addresses. Use them only on the right-hand side.",
        });
      }
    }
  }

  // 6) Timer rules
  if (opts.timerStrict) {
    const { timerNames, timersInVarTemp, hasVarStatic } = parseTimerInstances(scan);

    if (hasVarStatic) {
      errors.push({
        code: "VAR_STATIC_FORBIDDEN",
        severity: "ERROR",
        message: "Forbidden declaration block 'VAR STATIC' detected.",
        line_start: 1,
        line_end: 1,
        suggested_fix: "Use VAR / VAR_STAT as appropriate; do not emit VAR STATIC.",
      });
    }

    if (timersInVarTemp.size > 0) {
      const tempTimerArr = Array.from(timersInVarTemp);
      for (const tn of tempTimerArr) {
        errors.push({
          code: "TIMER_IN_VAR_TEMP",
          severity: "ERROR",
          message: `Timer instance "${tn}" declared in VAR_TEMP (forbidden).`,
          line_start: 1,
          line_end: 1,
          suggested_fix: "Declare IEC timer instances in persistent VAR/VAR_STAT, not VAR_TEMP.",
        });
      }
    }

    // Track IF nesting
    let ifDepth = 0;
    let ifDepthMax = 0;

    for (let i = 0; i < scan.length; i++) {
      const t = scan[i].trim().toUpperCase();

      // basic IF balance
      if (/^IF\b/.test(t)) {
        ifDepth++;
        ifDepthMax = Math.max(ifDepthMax, ifDepth);
      }
      if (/^END_IF\b/.test(t)) {
        ifDepth = Math.max(0, ifDepth - 1);
      }

      // forbid timer property assigns
      const prop = hasForbiddenTimerPropertyAssign(scan[i], timerNames);
      if (prop) {
        errors.push({
          code: "TIMER_PROPERTY_ASSIGN",
          severity: "ERROR",
          message: `Forbidden timer property assignment on "${prop}" (IN/PT must be passed via call).`,
          line_start: i + 1,
          line_end: i + 1,
          suggested_fix: `${prop}(IN := <condition>, PT := <time>);`,
        });
      }

      // forbid timer calls inside IF
      const call = isTimerCallLine(scan[i], timerNames);
      if (call && ifDepth > 0) {
        errors.push({
          code: "TIMER_CALL_IN_IF",
          severity: "ERROR",
          message: `Timer "${call}" is called inside an IF block (forbidden).`,
          line_start: i + 1,
          line_end: i + 1,
          suggested_fix: `Move ${call}(...) outside IF; pass the condition via IN := <cond>.`,
        });
      }
    }

    if (ifDepth !== 0) {
      errors.push({
        code: "IF_UNBALANCED",
        severity: "ERROR",
        message: "Unbalanced IF/END_IF blocks detected (output likely will not compile).",
        line_start: 1,
        line_end: raw.length,
        suggested_fix: "Ensure every IF has a matching END_IF;.",
      });
    }
  }

  // 7) Time literal sanity
  for (let i = 0; i < scan.length; i++) {
    if (/\bS5T#/i.test(scan[i])) {
      errors.push({
        code: "S5T_LITERAL_IN_SCL",
        severity: "ERROR",
        message: "S5T# literal found in SCL output; should be IEC Time literal T#... for TIA.",
        line_start: i + 1,
        line_end: i + 1,
        suggested_fix: "Replace S5T#... with T#... where the target type is Time.",
      });
    }
  }

  // 8) Forbidden legacy timer instructions
  for (let i = 0; i < scan.length; i++) {
    if (/\bS_(ODT|ODTS|OFFDT|PULSE|PEXT)\b/i.test(scan[i])) {
      const match = scan[i].match(/\b(S_(?:ODT|ODTS|OFFDT|PULSE|PEXT))\b/i);
      errors.push({
        code: "FORBIDDEN_LEGACY_TIMER",
        severity: "ERROR",
        message: `Legacy timer instruction "${match ? match[1] : "S_*"}" found. Must use IEC timers (TON/TOF/TP) only.`,
        line_start: i + 1,
        line_end: i + 1,
        suggested_fix: "Replace legacy S_* timer with IEC timer FB call: TimerName(IN := <expr>, PT := <time>); Use TON for on-delay, TOF for off-delay, TP for pulse.",
      });
    }
  }

  // 9) Scan-dependent fake timer countdown patterns
  // Detect: variable := variable - T#<literal> or variable := variable + T#<literal>
  // This catches countdown/increment hacks like: remainingTime := remainingTime - T#100MS;
  for (let i = 0; i < scan.length; i++) {
    if (/\w+\s*:=\s*\w+\s*[-+]\s*T#/i.test(scan[i])) {
      errors.push({
        code: "FAKE_TIMER_COUNTDOWN",
        severity: "ERROR",
        message: "Scan-dependent timer countdown/increment pattern detected (subtracting or adding T# constant each scan).",
        line_start: i + 1,
        line_end: i + 1,
        suggested_fix: "Replace countdown hack with IEC timer FB call: TimerName(IN := <expr>, PT := <time>); Called unconditionally every scan.",
      });
    }
  }

  // 10) Timer ET type mismatch - respects user-chosen symbol types
  // If user chose TIME for an address, direct assignment is correct (no TIME_TO_DINT needed).
  // If user chose DINT (or address is MD/DBD with no user type), TIME_TO_DINT IS required.
  const symTypes = opts.symbolTypes ?? {};

  function lookupSymbolType(varName: string): string | undefined {
    if (symTypes[varName]) return symTypes[varName].toUpperCase();
    const stripped = varName.replace(/^%/, "");
    if (symTypes[stripped]) return symTypes[stripped].toUpperCase();
    if (symTypes["%" + stripped]) return symTypes["%" + stripped].toUpperCase();
    for (const [addr, name] of Object.entries(symTypes)) {
      if (name && name.toUpperCase() === varName.toUpperCase()) return symTypes[addr]?.toUpperCase();
    }
    return undefined;
  }

  for (let i = 0; i < scan.length; i++) {
    if (/TIME_TO_DINT/i.test(scan[i])) continue;
    const etAssignMatch = /([A-Za-z_%#][A-Za-z0-9_%#.\[\]]*)\s*:=\s*([A-Za-z_%#][A-Za-z0-9_%#.\[\]"]*)\.ET\s*;/i.exec(scan[i]);
    if (etAssignMatch) {
      const lhs = etAssignMatch[1];
      const timerRef = etAssignMatch[2];

      const userType = lookupSymbolType(lhs);

      if (userType === "TIME") {
        continue;
      }

      if (userType === "DINT" || userType === "UDINT" || userType === "INT" || userType === "UINT") {
        errors.push({
          code: "TIMER_ET_TYPE_MISMATCH",
          severity: "ERROR",
          message: `Timer ET (TIME) assigned to ${userType} variable "${lhs}" without TIME_TO_DINT conversion.`,
          line_start: i + 1,
          line_end: i + 1,
          suggested_fix: `Use: ${lhs} := TIME_TO_DINT(${timerRef}.ET);`,
        });
        continue;
      }

      if (!userType && /(%?MD\d+|%?DBD\d+)/i.test(lhs)) {
        errors.push({
          code: "TIMER_ET_TYPE_MISMATCH",
          severity: "ERROR",
          message: `Timer ET (TIME) assigned to DINT variable "${lhs}" without TIME_TO_DINT conversion.`,
          line_start: i + 1,
          line_end: i + 1,
          suggested_fix: `Use: ${lhs} := TIME_TO_DINT(${timerRef}.ET);`,
        });
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

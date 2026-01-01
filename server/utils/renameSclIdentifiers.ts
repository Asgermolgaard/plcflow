type RenameResult = {
  ok: boolean;
  scl: string;
  errors: string[];
  warnings: string[];
};

const RESERVED = new Set([
  "IF","THEN","ELSE","ELSIF","END_IF",
  "CASE","OF","END_CASE",
  "FOR","TO","BY","DO","END_FOR",
  "WHILE","END_WHILE",
  "REPEAT","UNTIL","END_REPEAT",
  "VAR","VAR_INPUT","VAR_OUTPUT","VAR_IN_OUT","VAR_TEMP","VAR_STAT","END_VAR",
  "FUNCTION","END_FUNCTION","FUNCTION_BLOCK","END_FUNCTION_BLOCK",
  "BEGIN","END",
  "TRUE","FALSE","AND","OR","NOT","MOD","DIV",
]);

function isValidSiemensIdent(name: string): boolean {
  return /^[A-Za-z][A-Za-z0-9_]*$/.test(name) && !RESERVED.has(name.toUpperCase());
}

export function renameSclIdentifiers(
  sourceScl: string,
  map: Record<string, string>
): RenameResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const entries = Object.entries(map).filter(([k, v]) => k && v && k !== v);

  const seenNew = new Map<string, string>();
  for (const [oldName, newName] of entries) {
    if (!isValidSiemensIdent(oldName)) {
      warnings.push(`Old name "${oldName}" is not a standard Siemens identifier (still attempting rename).`);
    }
    if (!isValidSiemensIdent(newName)) {
      errors.push(`Invalid new tag name "${newName}" (must be A-Za-z then A-Za-z0-9_ and not a reserved keyword).`);
      continue;
    }
    const key = newName.toUpperCase();
    if (seenNew.has(key)) {
      errors.push(`Collision: "${newName}" is used for both "${seenNew.get(key)}" and "${oldName}".`);
    } else {
      seenNew.set(key, oldName);
    }
  }

  if (errors.length) return { ok: false, scl: "", errors, warnings };

  const lookup = new Map(entries.map(([o, n]) => [o, n]));

  let i = 0;
  const s = sourceScl;
  let out = "";

  enum State { Normal, LineComment, BlockComment, SingleQuoteString, DoubleQuoteIdent }
  let state = State.Normal;

  while (i < s.length) {
    const ch = s[i];
    const next = i + 1 < s.length ? s[i + 1] : "";

    if (state === State.Normal) {
      if (ch === "/" && next === "/") {
        state = State.LineComment;
        out += ch + next;
        i += 2;
        continue;
      }
      if (ch === "(" && next === "*") {
        state = State.BlockComment;
        out += ch + next;
        i += 2;
        continue;
      }
      if (ch === "'") {
        state = State.SingleQuoteString;
        out += ch;
        i += 1;
        continue;
      }
      if (ch === '"') {
        state = State.DoubleQuoteIdent;
        out += ch;
        i += 1;
        continue;
      }

      if (/[A-Za-z_]/.test(ch)) {
        let j = i + 1;
        while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j++;
        const ident = s.slice(i, j);
        const renamed = lookup.get(ident);
        out += renamed ?? ident;
        i = j;
        continue;
      }

      out += ch;
      i += 1;
      continue;
    }

    if (state === State.LineComment) {
      out += ch;
      i += 1;
      if (ch === "\n") state = State.Normal;
      continue;
    }

    if (state === State.BlockComment) {
      out += ch;
      i += 1;
      if (ch === "*" && next === ")") {
        out += next;
        i += 1;
        state = State.Normal;
      }
      continue;
    }

    if (state === State.SingleQuoteString) {
      out += ch;
      i += 1;

      if (ch === "'" && i < s.length && s[i] === "'") {
        out += s[i];
        i += 1;
        continue;
      }
      if (ch === "'") state = State.Normal;
      continue;
    }

    if (state === State.DoubleQuoteIdent) {
      const start = i;
      while (i < s.length && s[i] !== '"') i++;
      const content = s.slice(start, i);
      const renamed = lookup.get(content);
      out += renamed ?? content;

      if (i < s.length && s[i] === '"') {
        out += '"';
        i += 1;
      }
      state = State.Normal;
      continue;
    }
  }

  for (const [oldName] of entries) {
    if (!sourceScl.includes(oldName) && !sourceScl.includes(`"${oldName}"`)) {
      warnings.push(`Old tag "${oldName}" not found in SCL (no changes applied for it).`);
    }
  }

  return { ok: true, scl: out, errors, warnings };
}

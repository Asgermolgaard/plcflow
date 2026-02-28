export type DbHandlingMode = "optimized" | "classic" | "unchanged";

export function buildTranslationContextBlock(
  sourceDialect: "STL300" | "STL400",
  targetCpu: "S7-1200" | "S7-1500",
  dbHandlingMode: DbHandlingMode,
): string {
  const migration = `MIGRATION CONTEXT:
- This SCL is not greenfield code. It originates from translated Siemens STL.
- Preserve original control-flow, stack, timer, counter, pointer, and DB-access semantics unless an explicit safe modernization is allowed by the translation context below.
- When uncertain, prefer semantic preservation over stylistic cleanup.
- Do not "improve" low-level logic if that could change behavior.`;

  const sourceProfile = sourceDialect === "STL300"
    ? `SOURCE DIALECT PROFILE:
- Source is S7-300 STL.
- Assume ACCU1 / ACCU2 stack behavior only.
- Assume simpler jump and control-flow patterns than S7-400.
- Do not introduce S7-400-specific stack assumptions.
- Be careful with boolean grouping and JCN/JU reconstruction, but do not overcomplicate the control flow as if ACCU3/ACCU4 were involved.`
    : `SOURCE DIALECT PROFILE:
- Source is S7-400 STL.
- Assume ACCU1..4 stack behavior may be relevant.
- Assume richer jump and control-flow patterns may appear.
- Be more conservative with stack-sensitive math, jump reconstruction, and control-flow rewrites.
- Do not simplify logic in ways that could erase 4-accumulator or multi-branch behavior.`;

  let dbProfile: string;
  switch (dbHandlingMode) {
    case "optimized":
      dbProfile = `DB HANDLING PROFILE:
- DB handling mode is optimized.
- Prefer symbolic DB access when the current prompt has enough DB knowledge to prove it.
- Do not preserve raw DB offsets unnecessarily when a correct symbolic mapping is explicitly available.
- Do not invent DB members or arrays.
- If symbolic restructuring is not provable in the current prompt context, keep the safer representation.`;
      break;
    case "classic":
      dbProfile = `DB HANDLING PROFILE:
- DB handling mode is classic.
- Be conservative about DB layout changes.
- Preserve stable offset and layout semantics unless a symbolic conversion is explicitly justified by the current prompt context.
- Do not invent DB members or arrays.
- Prefer correctness and layout safety over cosmetic modernization.`;
      break;
    case "unchanged":
    default:
      dbProfile = `DB HANDLING PROFILE:
- DB handling mode is unchanged.
- Preserve raw DB offset semantics.
- Do not modernize DB offsets into symbolic DB members unless the current prompt explicitly allows that and the mapping is fully proven.
- Do not invent DB members or arrays.
- Prefer offset-preserving output over cleaner-looking restructuring.`;
      break;
  }

  const targetProfile = targetCpu === "S7-1200"
    ? `TARGET CPU PROFILE:
- Target is S7-1200 SCL.
- Output must be valid SCL only.
- Treat S7-1200 as the stricter target.
- Prefer conservative, safe, compile-oriented repairs when uncertain.
- IEC timers and counters only.`
    : `TARGET CPU PROFILE:
- Target is S7-1500 SCL.
- Output must be valid SCL only.
- IEC timers and counters only.
- Conservative low-level preservation is acceptable when needed to keep semantics.
- Do not introduce legacy STL or S5 timer constructs in the final output.`;

  return `TRANSLATION CONTEXT (AUTHORITATIVE)

${migration}

${sourceProfile}

${targetProfile}

${dbProfile}`;
}

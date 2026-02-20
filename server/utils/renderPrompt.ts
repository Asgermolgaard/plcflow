const PLACEHOLDERS = [
  "INSERT_CONTEXT_META_JSON",
  "OUTPUT_INSTRUCTIONS_BLOCK",
  "INSERT_USER_SYMBOL_JSON",
  "INSERT_USER_DB_STRUCTURES",
  "INSERT_RAW_STL_CODE",
  "INSERT_CURRENT_SCL_CODE",
  "INSERT_LLM_VERIFIER_JSON",
] as const;

export function renderPrompt(template: string, vars: Record<string, string>): string {
  let result = template;
  for (const key of PLACEHOLDERS) {
    if (key in vars) {
      result = result.split(`{${key}}`).join(vars[key]);
    }
  }
  return result;
}

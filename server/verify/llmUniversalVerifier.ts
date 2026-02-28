import { UNIVERSAL_LLM_VERIFIER_PROMPT } from "../prompts/universalLlmVerifier.prompt";
import { renderPrompt } from "../utils/renderPrompt";
import { callLLMWithBackoff } from "../utils/openaiClient";

export type Severity = "ERROR" | "WARN";

export type VerificationIssue = {
  code: string;
  severity: Severity;
  message: string;
  line_start: number;
  line_end: number;
  suggested_fix?: string;
};

export type LlmVerifyResult = {
  ok: boolean;
  errors: VerificationIssue[];
  warnings: VerificationIssue[];
};

function validateIssue(item: unknown): item is VerificationIssue {
  if (!item || typeof item !== "object") return false;
  const o = item as Record<string, unknown>;
  return (
    typeof o.code === "string" &&
    (o.severity === "ERROR" || o.severity === "WARN") &&
    typeof o.message === "string" &&
    typeof o.line_start === "number" &&
    typeof o.line_end === "number"
  );
}

function validateResult(parsed: unknown): LlmVerifyResult | null {
  if (!parsed || typeof parsed !== "object") return null;
  const o = parsed as Record<string, unknown>;
  if (typeof o.ok !== "boolean") return null;
  if (!Array.isArray(o.errors) || !Array.isArray(o.warnings)) return null;
  for (const e of o.errors) {
    if (!validateIssue(e)) return null;
  }
  for (const w of o.warnings) {
    if (!validateIssue(w)) return null;
  }
  return {
    ok: o.ok,
    errors: o.errors as VerificationIssue[],
    warnings: o.warnings as VerificationIssue[],
  };
}

export async function llmVerifyUniversal(args: {
  contextMetaJson: string;
  translationContextBlock: string;
  outputInstructionsBlock: string;
  userSymbolJson: string;
  userDbStructures: string;
  rawStl: string;
  currentScl: string;
  userEditRequest?: string;
  model?: string;
  maxTokens?: number;
}): Promise<{ result: LlmVerifyResult; rawText: string }> {
  const systemPrompt = renderPrompt(UNIVERSAL_LLM_VERIFIER_PROMPT, {
    INSERT_CONTEXT_META_JSON: args.contextMetaJson,
    INSERT_TRANSLATION_CONTEXT_BLOCK: args.translationContextBlock,
    INSERT_USER_SYMBOL_JSON: args.userSymbolJson,
    INSERT_USER_DB_STRUCTURES: args.userDbStructures,
    INSERT_RAW_STL_CODE: args.rawStl,
    INSERT_CURRENT_SCL_CODE: args.currentScl,
    INSERT_USER_EDIT_REQUEST: args.userEditRequest || "",
  });

  const model = args.model ?? "gpt-5.2";
  const maxTokens = args.maxTokens ?? 4096;

  const { text: rawText } = await callLLMWithBackoff({
    model,
    max_completion_tokens: maxTokens,
    temperature: 0,
    system: systemPrompt,
    messages: [
      { role: "user", content: "Verify the CURRENT_SCL against SOURCE_STL and return the JSON report." },
    ],
  });

  let jsonText = rawText.trim();
  if (jsonText.startsWith("```json")) jsonText = jsonText.slice(7);
  else if (jsonText.startsWith("```")) jsonText = jsonText.slice(3);
  if (jsonText.endsWith("```")) jsonText = jsonText.slice(0, -3);
  jsonText = jsonText.trim();

  try {
    const parsed = JSON.parse(jsonText);
    const validated = validateResult(parsed);
    if (validated) {
      const okConsistent = validated.ok === (validated.errors.length === 0);
      if (!okConsistent) {
        validated.ok = validated.errors.length === 0;
      }
      return { result: validated, rawText };
    }
  } catch {}

  const debugFlag = process.env.DEBUG_LLM === "true";
  if (debugFlag) {
    console.error("[LLM Verifier] Invalid JSON response (first 500 chars):", rawText.substring(0, 500));
  }

  return {
    result: {
      ok: false,
      errors: [
        {
          code: "COMPILATION_RISK",
          severity: "ERROR",
          message: "LLM verifier returned invalid JSON",
          line_start: 1,
          line_end: 1,
        },
      ],
      warnings: [],
    },
    rawText,
  };
}

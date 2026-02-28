import { UNIVERSAL_REPAIR_PROMPT } from "../prompts/universalRepairAgent.prompt";
import { renderPrompt } from "../utils/renderPrompt";
import { callLLMWithBackoff } from "../utils/openaiClient";

export async function llmRepairUniversal(args: {
  contextMetaJson: string;
  translationContextBlock: string;
  outputInstructionsBlock: string;
  userSymbolJson: string;
  userDbStructures: string;
  rawStl: string;
  currentScl: string;
  llmVerifierJson: string;
  userEditRequest?: string;
  model?: string;
  maxTokens?: number;
}): Promise<{ patchedScl: string; rawText: string; rejected: boolean; rejectReason?: string }> {
  const editIntentBlock = args.userEditRequest
    ? `\nEDIT_INTENT (HARD CONSTRAINTS — EDIT/UPDATE OPERATION)\n- user_request: "${args.userEditRequest}"\n- do_not_revert: true\n- preserve_user_patch: "Prefer keeping the user's intended change even if prior translation conventions differ. Only modify the user's change if it is impossible to compile or pass hard deterministic rules."\n- allowed_changes: "Only change the smallest possible set of lines to satisfy verifier errors and compilation. Do not rewrite unrelated areas."\n- priority_order: "1) hard deterministic rules, 2) user edit intent, 3) everything else"\n`
    : "";

  const systemPrompt = renderPrompt(UNIVERSAL_REPAIR_PROMPT, {
    INSERT_CONTEXT_META_JSON: args.contextMetaJson,
    INSERT_TRANSLATION_CONTEXT_BLOCK: args.translationContextBlock,
    OUTPUT_INSTRUCTIONS_BLOCK: args.outputInstructionsBlock,
    INSERT_USER_SYMBOL_JSON: args.userSymbolJson,
    INSERT_USER_DB_STRUCTURES: args.userDbStructures,
    INSERT_RAW_STL_CODE: args.rawStl,
    INSERT_CURRENT_SCL_CODE: args.currentScl,
    INSERT_LLM_VERIFIER_JSON: args.llmVerifierJson,
    INSERT_EDIT_INTENT_BLOCK: editIntentBlock,
  });

  const model = args.model ?? "gpt-5.2";
  const maxTokens = args.maxTokens ?? 8192;

  const { text: rawText } = await callLLMWithBackoff({
    model,
    max_completion_tokens: maxTokens,
    temperature: 0,
    system: systemPrompt,
    messages: [
      { role: "user", content: "Fix the SCL code according to the errors in the LLM verifier report." },
    ],
  });

  if (rawText.includes("```")) {
    const debugFlag = process.env.DEBUG_LLM === "true";
    if (debugFlag) {
      console.error("[LLM Repair] Rejected: output contains markdown fences");
    }
    return {
      patchedScl: args.currentScl,
      rawText,
      rejected: true,
      rejectReason: "Output contains markdown fences",
    };
  }

  const isStrictSilence = args.outputInstructionsBlock.includes("STRICT SILENCE");
  if (isStrictSilence) {
    if (rawText.includes("//") || rawText.includes("(*") || rawText.includes("*)")) {
      const debugFlag = process.env.DEBUG_LLM === "true";
      if (debugFlag) {
        console.error("[LLM Repair] Rejected: STRICT SILENCE mode but output contains comment markers");
      }
      return {
        patchedScl: args.currentScl,
        rawText,
        rejected: true,
        rejectReason: "STRICT SILENCE mode but output contains comment markers",
      };
    }
  }

  return {
    patchedScl: rawText.trim(),
    rawText,
    rejected: false,
  };
}

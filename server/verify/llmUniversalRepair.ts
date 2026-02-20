import Anthropic from "@anthropic-ai/sdk";
import { UNIVERSAL_REPAIR_PROMPT } from "../prompts/universalRepairAgent.prompt";
import { renderPrompt } from "../utils/renderPrompt";

export async function llmRepairUniversal(args: {
  contextMetaJson: string;
  outputInstructionsBlock: string;
  userSymbolJson: string;
  userDbStructures: string;
  rawStl: string;
  currentScl: string;
  llmVerifierJson: string;
  model?: string;
  maxTokens?: number;
}): Promise<{ patchedScl: string; rawText: string; rejected: boolean; rejectReason?: string }> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY not configured for LLM repair");
  }

  const systemPrompt = renderPrompt(UNIVERSAL_REPAIR_PROMPT, {
    INSERT_CONTEXT_META_JSON: args.contextMetaJson,
    OUTPUT_INSTRUCTIONS_BLOCK: args.outputInstructionsBlock,
    INSERT_USER_SYMBOL_JSON: args.userSymbolJson,
    INSERT_USER_DB_STRUCTURES: args.userDbStructures,
    INSERT_RAW_STL_CODE: args.rawStl,
    INSERT_CURRENT_SCL_CODE: args.currentScl,
    INSERT_LLM_VERIFIER_JSON: args.llmVerifierJson,
  });

  const anthropic = new Anthropic({ apiKey });
  const model = args.model ?? "claude-opus-4-20250514";
  const maxTokens = args.maxTokens ?? 8192;

  const message = await anthropic.messages.create({
    model,
    max_tokens: maxTokens,
    temperature: 0,
    system: systemPrompt,
    messages: [
      { role: "user", content: "Fix the SCL code according to the errors in the LLM verifier report." },
    ],
  });

  const block = message.content.find((b) => b.type === "text");
  const rawText = block && block.type === "text" ? block.text : "";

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

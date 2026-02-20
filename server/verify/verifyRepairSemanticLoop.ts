import { verifyRepairDeterministicLoop, type VerifyRepairResult } from "./sclDeterministicLoop";
import { llmVerifyUniversal, type LlmVerifyResult } from "./llmUniversalVerifier";
import { llmRepairUniversal } from "./llmUniversalRepair";
import { sanitizeSclOutput } from "../utils/sclSanitizer";
import type { CommentPrefs } from "../utils/commentPrefs";
import type { PromptContext } from "../utils/outputInstructions";

export type VerifyRepairSemanticResult = VerifyRepairResult & {
  llmVerifier?: LlmVerifyResult;
  llmVerifierRaw?: string;
};

export async function verifyRepairSemanticLoop(args: {
  originalStl: string;
  dataStructureJson: string;
  dbSourcesJson: string;
  initialScl: string;
  commentPolicyJson: string;
  allowComments: boolean;
  inputNames?: string[];
  inputAddresses?: string[];
  maxAttempts?: number;
  symbolTypes?: Record<string, string>;

  contextMetaJson: string;
  outputInstructionsBlock: string;
  userSymbolJson: string;
  userDbStructures: string;
  commentPrefsForSanitizer: CommentPrefs;
  promptContextForSanitizer: PromptContext;
}): Promise<VerifyRepairSemanticResult> {
  const debugFlag = process.env.DEBUG_LLM === "true";

  const det = await verifyRepairDeterministicLoop({
    originalStl: args.originalStl,
    dataStructureJson: args.dataStructureJson,
    dbSourcesJson: args.dbSourcesJson,
    initialScl: args.initialScl,
    commentPolicyJson: args.commentPolicyJson,
    allowComments: args.allowComments,
    inputNames: args.inputNames,
    inputAddresses: args.inputAddresses,
    maxAttempts: args.maxAttempts,
    symbolTypes: args.symbolTypes,
  });

  if (!det.ok) {
    return det;
  }

  let currentScl = det.scl_final;

  const v1 = await llmVerifyUniversal({
    contextMetaJson: args.contextMetaJson,
    outputInstructionsBlock: args.outputInstructionsBlock,
    userSymbolJson: args.userSymbolJson,
    userDbStructures: args.userDbStructures,
    rawStl: args.originalStl,
    currentScl,
  });

  if (v1.result.ok) {
    return { ...det, scl_final: currentScl };
  }

  if (debugFlag) {
    console.log("[Semantic Loop] LLM verifier found errors:", v1.result.errors.length, "warnings:", v1.result.warnings.length);
  }

  const maxSemanticAttempts = 2;
  let latestVerifierResult = v1.result;
  let latestVerifierRaw = v1.rawText;

  for (let attempt = 1; attempt <= maxSemanticAttempts; attempt++) {
    if (debugFlag) {
      console.log(`[Semantic Loop] Repair attempt ${attempt}/${maxSemanticAttempts}`);
    }

    const repair = await llmRepairUniversal({
      contextMetaJson: args.contextMetaJson,
      outputInstructionsBlock: args.outputInstructionsBlock,
      userSymbolJson: args.userSymbolJson,
      userDbStructures: args.userDbStructures,
      rawStl: args.originalStl,
      currentScl,
      llmVerifierJson: JSON.stringify(latestVerifierResult),
    });

    if (repair.rejected) {
      if (debugFlag) {
        console.error(`[Semantic Loop] Repair rejected: ${repair.rejectReason}`);
      }
      return {
        ...det,
        scl_final: currentScl,
        llmVerifier: latestVerifierResult,
        llmVerifierRaw: debugFlag ? latestVerifierRaw : undefined,
      };
    }

    const candidate = sanitizeSclOutput(
      repair.patchedScl,
      args.commentPrefsForSanitizer,
      args.promptContextForSanitizer,
    );

    const det2 = await verifyRepairDeterministicLoop({
      originalStl: args.originalStl,
      dataStructureJson: args.dataStructureJson,
      dbSourcesJson: args.dbSourcesJson,
      initialScl: candidate,
      commentPolicyJson: args.commentPolicyJson,
      allowComments: args.allowComments,
      inputNames: args.inputNames,
      inputAddresses: args.inputAddresses,
      maxAttempts: args.maxAttempts,
      symbolTypes: args.symbolTypes,
    });

    if (!det2.ok) {
      if (debugFlag) {
        console.error("[Semantic Loop] Deterministic verify failed after repair, using best available SCL");
      }
      currentScl = det2.scl_current;
      continue;
    }

    currentScl = det2.scl_final;

    const vNext = await llmVerifyUniversal({
      contextMetaJson: args.contextMetaJson,
      outputInstructionsBlock: args.outputInstructionsBlock,
      userSymbolJson: args.userSymbolJson,
      userDbStructures: args.userDbStructures,
      rawStl: args.originalStl,
      currentScl,
    });

    latestVerifierResult = vNext.result;
    latestVerifierRaw = vNext.rawText;

    if (vNext.result.ok) {
      return {
        ...det2,
        scl_final: currentScl,
        attempts_used: det.attempts_used + attempt,
      };
    }

    if (debugFlag) {
      console.log(`[Semantic Loop] Attempt ${attempt} - still ${vNext.result.errors.length} errors remaining`);
    }

    if (attempt === maxSemanticAttempts) {
      return {
        ...det2,
        scl_final: currentScl,
        attempts_used: det.attempts_used + attempt,
        llmVerifier: latestVerifierResult,
        llmVerifierRaw: debugFlag ? latestVerifierRaw : undefined,
      };
    }
  }

  return {
    ...det,
    scl_final: currentScl,
    llmVerifier: latestVerifierResult,
  };
}

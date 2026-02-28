import { verifyRepairDeterministicLoop, type VerifyRepairResult } from "./sclDeterministicLoop";
import { llmVerifyUniversal, type LlmVerifyResult } from "./llmUniversalVerifier";
import { llmRepairUniversal } from "./llmUniversalRepair";
import { sanitizeSclOutput } from "../utils/sclSanitizer";
import type { CommentPrefs } from "../utils/commentPrefs";
import type { PromptContext } from "../utils/outputInstructions";
import { computeEditFingerprint, verifyEditFingerprint } from "../utils/editFingerprint";

export type VerifyRepairSemanticResult = VerifyRepairResult & {
  llmVerifier?: LlmVerifyResult;
  llmVerifierRaw?: string;
  editRevertedByRepair?: boolean;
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
  userEditRequest?: string;
  preEditScl?: string;

  contextMetaJson: string;
  translationContextBlock: string;
  outputInstructionsBlock: string;
  userSymbolJson: string;
  userDbStructures: string;
  commentPrefsForSanitizer: CommentPrefs;
  promptContextForSanitizer: PromptContext;
}): Promise<VerifyRepairSemanticResult> {
  const debugFlag = process.env.DEBUG_LLM === "true";

  const editFp = (args.userEditRequest && args.preEditScl)
    ? computeEditFingerprint(args.preEditScl, args.initialScl)
    : null;

  if (editFp && debugFlag) {
    console.log(`[Semantic Loop] Edit fingerprint: ${editFp.keyPatterns.length} key patterns tracked`);
  }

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
    userEditRequest: args.userEditRequest,
    translationContextBlock: args.translationContextBlock,
  });

  if (!det.ok) {
    return det;
  }

  let currentScl = det.scl_final;

  let editReverted = false;

  if (editFp && det.ok) {
    const fpCheck = verifyEditFingerprint(editFp, currentScl);
    if (!fpCheck.preserved) {
      if (debugFlag) {
        console.warn(`[Semantic Loop] EDIT_REVERTED_BY_REPAIR after deterministic loop. Missing: ${fpCheck.missingPatterns.join(" | ")}`);
      }
      editReverted = true;

      const editRevertRepair = await llmRepairUniversal({
        contextMetaJson: args.contextMetaJson,
        translationContextBlock: args.translationContextBlock,
        outputInstructionsBlock: args.outputInstructionsBlock,
        userSymbolJson: args.userSymbolJson,
        userDbStructures: args.userDbStructures,
        rawStl: args.originalStl,
        currentScl,
        llmVerifierJson: JSON.stringify({
          ok: false,
          errors: [{
            code: "EDIT_REVERTED_BY_REPAIR",
            severity: "ERROR",
            message: `User edit was reverted by deterministic repair. Missing patterns: ${fpCheck.missingPatterns.slice(0, 3).join("; ")}`,
            line_start: 1,
            line_end: 1,
            suggested_fix: `Restore the user's edit: "${args.userEditRequest}". Patterns that must be present: ${fpCheck.missingPatterns.slice(0, 3).join("; ")}`,
          }],
          warnings: [],
        }),
        userEditRequest: args.userEditRequest,
      });

      if (!editRevertRepair.rejected) {
        const restoredScl = sanitizeSclOutput(
          editRevertRepair.patchedScl,
          args.commentPrefsForSanitizer,
          args.promptContextForSanitizer,
        );
        const detRestore = await verifyRepairDeterministicLoop({
          originalStl: args.originalStl,
          dataStructureJson: args.dataStructureJson,
          dbSourcesJson: args.dbSourcesJson,
          initialScl: restoredScl,
          commentPolicyJson: args.commentPolicyJson,
          allowComments: args.allowComments,
          inputNames: args.inputNames,
          inputAddresses: args.inputAddresses,
          maxAttempts: 2,
          symbolTypes: args.symbolTypes,
          userEditRequest: args.userEditRequest,
          translationContextBlock: args.translationContextBlock,
        });
        if (detRestore.ok) {
          currentScl = detRestore.scl_final;
          const fpRecheck = verifyEditFingerprint(editFp, currentScl);
          editReverted = !fpRecheck.preserved;
        }
      }
    }
  }

  const v1 = await llmVerifyUniversal({
    contextMetaJson: args.contextMetaJson,
    translationContextBlock: args.translationContextBlock,
    outputInstructionsBlock: args.outputInstructionsBlock,
    userSymbolJson: args.userSymbolJson,
    userDbStructures: args.userDbStructures,
    rawStl: args.originalStl,
    currentScl,
    userEditRequest: args.userEditRequest,
  });

  if (v1.result.ok) {
    return { ...det, scl_final: currentScl, editRevertedByRepair: editReverted };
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
      translationContextBlock: args.translationContextBlock,
      outputInstructionsBlock: args.outputInstructionsBlock,
      userSymbolJson: args.userSymbolJson,
      userDbStructures: args.userDbStructures,
      rawStl: args.originalStl,
      currentScl,
      llmVerifierJson: JSON.stringify(latestVerifierResult),
      userEditRequest: args.userEditRequest,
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
        editRevertedByRepair: editReverted,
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
      userEditRequest: args.userEditRequest,
      translationContextBlock: args.translationContextBlock,
    });

    if (!det2.ok) {
      if (debugFlag) {
        console.error("[Semantic Loop] Deterministic verify failed after repair, using best available SCL");
      }
      currentScl = det2.scl_current;
      continue;
    }

    currentScl = det2.scl_final;

    if (editFp) {
      const fpCheck = verifyEditFingerprint(editFp, currentScl);
      if (!fpCheck.preserved) {
        if (debugFlag) {
          console.warn(`[Semantic Loop] EDIT_REVERTED_BY_REPAIR after semantic repair attempt ${attempt}. Missing: ${fpCheck.missingPatterns.join(" | ")}`);
        }
        editReverted = true;
        latestVerifierResult = {
          ok: false,
          errors: [{
            code: "EDIT_REVERTED_BY_REPAIR",
            severity: "ERROR",
            message: `User edit was reverted by repair. Missing patterns: ${fpCheck.missingPatterns.slice(0, 3).join("; ")}. Restore the user's intended change.`,
            line_start: 1,
            line_end: 1,
            suggested_fix: `Restore the user's edit: "${args.userEditRequest}". The following code patterns must be present: ${fpCheck.missingPatterns.slice(0, 3).join("; ")}`,
          }],
          warnings: latestVerifierResult.warnings || [],
        };
        continue;
      }
    }

    const vNext = await llmVerifyUniversal({
      contextMetaJson: args.contextMetaJson,
      translationContextBlock: args.translationContextBlock,
      outputInstructionsBlock: args.outputInstructionsBlock,
      userSymbolJson: args.userSymbolJson,
      userDbStructures: args.userDbStructures,
      rawStl: args.originalStl,
      currentScl,
      userEditRequest: args.userEditRequest,
    });

    latestVerifierResult = vNext.result;
    latestVerifierRaw = vNext.rawText;

    if (vNext.result.ok) {
      return {
        ...det2,
        scl_final: currentScl,
        attempts_used: det.attempts_used + attempt,
        editRevertedByRepair: editReverted,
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
        editRevertedByRepair: editReverted,
      };
    }
  }

  return {
    ...det,
    scl_final: currentScl,
    llmVerifier: latestVerifierResult,
    editRevertedByRepair: editReverted,
  };
}

import { verifySclDeterministic, VerifyResult } from "./sclDeterministicVerifier";
import { SCL_DETERMINISTIC_REPAIR_SYSTEM_PROMPT } from "../prompts/sclDeterministicRepair";
import { callLLMWithBackoff } from "../utils/openaiClient";

async function callLLM(systemPrompt: string, vars: Record<string, string>): Promise<string> {
  let final = systemPrompt;
  for (const [k, v] of Object.entries(vars)) {
    final = final.replaceAll(`{${k}}`, v);
  }

  const { text } = await callLLMWithBackoff({
    model: "gpt-5.2",
    max_completion_tokens: 8192,
    temperature: 0,
    system: final,
    messages: [
      { role: "user", content: "Fix the SCL code according to the errors in the report." }
    ]
  });

  if (!text) throw new Error("Unexpected response type from LLM");
  return text;
}

export type VerifyRepairResult = 
  | {
      ok: true;
      stage: "done";
      attempts_used: number;
      scl_final: string;
      deterministic_report_final: VerifyResult;
    }
  | {
      ok: false;
      stage: "deterministic_verify" | "unknown";
      attempt: number;
      max_attempts: number;
      scl_current: string;
      deterministic_report?: VerifyResult;
    };

export async function verifyRepairDeterministicLoop(args: {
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
  translationContextBlock?: string;
}): Promise<VerifyRepairResult> {
  const maxAttempts = args.maxAttempts ?? 3;
  let scl = args.initialScl;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const report = verifySclDeterministic(scl, {
      allowComments: args.allowComments,
      inputNames: args.inputNames ?? [],
      inputAddresses: args.inputAddresses ?? [],
      timerStrict: true,
      symbolTypes: args.symbolTypes,
    });

    if (report.ok) {
      return {
        ok: true,
        stage: "done",
        attempts_used: attempt,
        scl_final: scl,
        deterministic_report_final: report,
      };
    }

    if (attempt === maxAttempts) {
      return {
        ok: false,
        stage: "deterministic_verify",
        attempt,
        max_attempts: maxAttempts,
        scl_current: scl,
        deterministic_report: report,
      };
    }

    const editIntentBlock = args.userEditRequest
      ? `\nEDIT_INTENT (HARD CONSTRAINTS — EDIT/UPDATE OPERATION)\n- user_request: "${args.userEditRequest}"\n- do_not_revert: true\n- preserve_user_patch: "Prefer keeping the user's intended change even if prior translation conventions differ. Only modify the user's change if it is impossible to compile or pass hard deterministic rules."\n- allowed_changes: "Only change the smallest possible set of lines to satisfy verifier errors and compilation. Do not rewrite unrelated areas."\n`
      : "";

    const repaired = await callLLM(SCL_DETERMINISTIC_REPAIR_SYSTEM_PROMPT, {
      ORIGINAL_STL: args.originalStl,
      DATA_STRUCTURE_JSON: args.dataStructureJson,
      DB_SOURCES_JSON: args.dbSourcesJson,
      BROKEN_SCL: scl,
      DETERMINISTIC_REPORT_JSON: JSON.stringify(report),
      COMMENT_POLICY_JSON: args.commentPolicyJson,
      EDIT_INTENT_BLOCK: editIntentBlock,
      TRANSLATION_CONTEXT_BLOCK: args.translationContextBlock || "",
    });

    scl = repaired;
  }

  return { ok: false, stage: "unknown", attempt: maxAttempts, max_attempts: maxAttempts, scl_current: scl };
}

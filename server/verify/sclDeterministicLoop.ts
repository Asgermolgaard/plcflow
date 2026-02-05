import Anthropic from "@anthropic-ai/sdk";
import { verifySclDeterministic, VerifyResult } from "./sclDeterministicVerifier";
import { SCL_DETERMINISTIC_REPAIR_SYSTEM_PROMPT } from "../prompts/sclDeterministicRepair";

async function callLLM(systemPrompt: string, vars: Record<string, string>): Promise<string> {
  let final = systemPrompt;
  for (const [k, v] of Object.entries(vars)) {
    final = final.replaceAll(`{${k}}`, v);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY not configured for repair");
  }

  const anthropic = new Anthropic({ apiKey });
  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 8192,
    temperature: 0,
    system: final,
    messages: [
      { role: "user", content: "Fix the SCL code according to the errors in the report." }
    ]
  });

  const block = message.content[0];
  if (block.type === "text") {
    return block.text;
  }
  throw new Error("Unexpected response type from LLM");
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
}): Promise<VerifyRepairResult> {
  const maxAttempts = args.maxAttempts ?? 3;
  let scl = args.initialScl;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const report = verifySclDeterministic(scl, {
      allowComments: args.allowComments,
      inputNames: args.inputNames ?? [],
      inputAddresses: args.inputAddresses ?? [],
      timerStrict: true,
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

    const repaired = await callLLM(SCL_DETERMINISTIC_REPAIR_SYSTEM_PROMPT, {
      ORIGINAL_STL: args.originalStl,
      DATA_STRUCTURE_JSON: args.dataStructureJson,
      DB_SOURCES_JSON: args.dbSourcesJson,
      BROKEN_SCL: scl,
      DETERMINISTIC_REPORT_JSON: JSON.stringify(report),
      COMMENT_POLICY_JSON: args.commentPolicyJson,
    });

    scl = repaired;
  }

  return { ok: false, stage: "unknown", attempt: maxAttempts, max_attempts: maxAttempts, scl_current: scl };
}

import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { callLLMWithBackoff } from "./openaiClient";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function resolvePromptPath(filename: string): string {
  const possiblePaths = [
    join(__dirname, "..", "prompts", filename),
    join(process.cwd(), "dist", "prompts", filename),
    join(process.cwd(), "server", "prompts", filename),
    join(process.cwd(), "prompts", filename),
  ];
  for (const p of possiblePaths) {
    try {
      if (existsSync(p)) return p;
    } catch {}
  }
  throw new Error(`Prompt file not found: ${filename}`);
}

function stripMarkdownFences(text: string): string {
  let t = text.trim();
  if (t.startsWith("```json")) t = t.slice(7);
  else if (t.startsWith("```")) t = t.slice(3);
  if (t.endsWith("```")) t = t.slice(0, -3);
  return t.trim();
}

function stripWarnAssumeComments(scl: string): string {
  return scl
    .split(/\r?\n/)
    .filter(line => {
      const t = line.trimStart();
      return !t.startsWith("// WARN:") && !t.startsWith("// ASSUME:");
    })
    .join("\r\n");
}

const DEFAULT_ADDRESS_GROUP = { I: [], Q: [], M: [], DB: [], T: [], C: [] };
const DEFAULT_FLAGS = { uses_jumps: false, uses_indirect_addressing: false };
const DEP_SUB_KEYS = ["dbs_touched", "flags", "called_blocks", "tia_checklist"] as const;

function normalizeSummaryShape(obj: Record<string, unknown>): Record<string, unknown> {
  if (!obj.dependencies || typeof obj.dependencies !== "object" || Array.isArray(obj.dependencies)) {
    obj.dependencies = {};
  }
  const deps = obj.dependencies as Record<string, unknown>;

  for (const key of DEP_SUB_KEYS) {
    if (key in obj && !(key in deps)) {
      deps[key] = obj[key];
    }
    delete obj[key];
  }

  if (!deps.reads || typeof deps.reads !== "object") deps.reads = { ...DEFAULT_ADDRESS_GROUP };
  if (!deps.writes || typeof deps.writes !== "object") deps.writes = { ...DEFAULT_ADDRESS_GROUP };

  const reads = deps.reads as Record<string, unknown>;
  const writes = deps.writes as Record<string, unknown>;
  for (const area of ["I", "Q", "M", "DB", "T", "C"]) {
    if (!Array.isArray(reads[area])) reads[area] = [];
    if (!Array.isArray(writes[area])) writes[area] = [];
  }

  if (!Array.isArray(deps.dbs_touched)) deps.dbs_touched = [];
  if (!deps.flags || typeof deps.flags !== "object") deps.flags = { ...DEFAULT_FLAGS };
  if (!Array.isArray(deps.called_blocks)) deps.called_blocks = [];
  if (!Array.isArray(deps.tia_checklist)) deps.tia_checklist = [];

  if (!Array.isArray(obj.warnings)) obj.warnings = [];

  return obj;
}

function lightValidateSummary(obj: unknown): boolean {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  const o = obj as Record<string, unknown>;
  const requiredKeys = ["overview", "sequences", "outputs", "timers", "data_blocks", "safety_and_interlocks", "assumptions", "warnings", "dependencies"];
  for (const k of requiredKeys) {
    if (!(k in o)) return false;
  }
  if (!o.overview || typeof o.overview !== "object") return false;
  return true;
}

export async function generateFunctionalitySummary(args: {
  targetCpu: string;
  sclCode: string;
  symbolTableJson?: string;
  dbDefinitionsText?: string;
  originalStl?: string;
  issuesJson?: string;
}): Promise<Record<string, unknown> | null> {
  try {
    const promptTemplate = readFileSync(resolvePromptPath("functionality_summary.prompt"), "utf-8");

    const cleanScl = stripWarnAssumeComments(args.sclCode);

    const prompt = promptTemplate
      .replace("{INSERT_TARGET_CPU}", args.targetCpu)
      .replace("{INSERT_USER_SYMBOL_JSON}", args.symbolTableJson || "{}")
      .replace("{INSERT_USER_DB_STRUCTURES}", args.dbDefinitionsText || "")
      .replace("{INSERT_TRANSLATED_SCL_CODE}", cleanScl)
      .replace("{INSERT_ORIGINAL_STL_CODE_OR_EMPTY}", args.originalStl || "")
      .replace("{INSERT_ISSUES_JSON_OR_EMPTY}", args.issuesJson || "[]");

    const { text: rawText } = await callLLMWithBackoff({
      model: "gpt-5-mini",
      max_completion_tokens: 8192,
      temperature: 0,
      system: prompt,
      messages: [{ role: "user", content: "Generate the Functionality Summary JSON now." }],
    });

    if (!rawText) return null;

    const parsed = JSON.parse(stripMarkdownFences(rawText));
    const normalized = normalizeSummaryShape(parsed);
    if (!lightValidateSummary(normalized)) return null;

    return normalized;
  } catch (error) {
    console.error("Functionality summary generation failed:", error);
    return null;
  }
}

export async function generateIncrementalSummary(args: {
  targetCpu: string;
  previousSummaryJson: string;
  symbolTableJson?: string;
  dbDefinitionsText?: string;
  newSclCode: string;
  oldSclCode: string;
  userEditNote?: string;
}): Promise<Record<string, unknown> | null> {
  try {
    const promptTemplate = readFileSync(resolvePromptPath("incremental_update_summary.prompt"), "utf-8");

    const cleanNewScl = stripWarnAssumeComments(args.newSclCode);
    const cleanOldScl = stripWarnAssumeComments(args.oldSclCode);

    const prompt = promptTemplate
      .replace(/{INSERT_TARGET_CPU}/g, args.targetCpu)
      .replace("{INSERT_PREVIOUS_SUMMARY_JSON}", args.previousSummaryJson)
      .replace("{INSERT_USER_SYMBOL_JSON}", args.symbolTableJson || "{}")
      .replace("{INSERT_USER_DB_STRUCTURES}", args.dbDefinitionsText || "")
      .replace("{INSERT_TRANSLATED_SCL_CODE_NEW}", cleanNewScl)
      .replace("{INSERT_TRANSLATED_SCL_CODE_OLD}", cleanOldScl)
      .replace("{INSERT_USER_EDIT_NOTE_OR_EMPTY}", args.userEditNote || "");

    const { text: rawText } = await callLLMWithBackoff({
      model: "gpt-5-mini",
      max_completion_tokens: 8192,
      temperature: 0,
      system: prompt,
      messages: [{ role: "user", content: "Return the updated Functionality Summary JSON now." }],
    });

    if (!rawText) return null;

    const parsed = JSON.parse(stripMarkdownFences(rawText));
    const normalized = normalizeSummaryShape(parsed);
    if (!lightValidateSummary(normalized)) return null;

    return normalized;
  } catch (error) {
    console.error("Incremental summary update failed:", error);
    return null;
  }
}

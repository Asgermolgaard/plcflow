import Anthropic from "@anthropic-ai/sdk";
import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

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

function lightValidateSummary(obj: unknown): boolean {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  const o = obj as Record<string, unknown>;
  const requiredKeys = ["overview", "sequences", "outputs", "timers", "data_blocks", "safety_and_interlocks", "assumptions"];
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
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  try {
    const promptTemplate = readFileSync(resolvePromptPath("functionality_summary.prompt"), "utf-8");

    const prompt = promptTemplate
      .replace("{INSERT_TARGET_CPU}", args.targetCpu)
      .replace("{INSERT_USER_SYMBOL_JSON}", args.symbolTableJson || "{}")
      .replace("{INSERT_USER_DB_STRUCTURES}", args.dbDefinitionsText || "")
      .replace("{INSERT_TRANSLATED_SCL_CODE}", args.sclCode)
      .replace("{INSERT_ORIGINAL_STL_CODE_OR_EMPTY}", args.originalStl || "")
      .replace("{INSERT_ISSUES_JSON_OR_EMPTY}", args.issuesJson || "[]");

    const anthropic = new Anthropic({ apiKey });
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 8192,
      temperature: 0,
      system: prompt,
      messages: [{ role: "user", content: "Generate the Functionality Summary JSON now." }],
    });

    const textBlock = message.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") return null;

    const parsed = JSON.parse(stripMarkdownFences(textBlock.text));
    if (!lightValidateSummary(parsed)) return null;

    return parsed;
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
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  try {
    const promptTemplate = readFileSync(resolvePromptPath("incremental_update_summary.prompt"), "utf-8");

    const prompt = promptTemplate
      .replace(/{INSERT_TARGET_CPU}/g, args.targetCpu)
      .replace("{INSERT_PREVIOUS_SUMMARY_JSON}", args.previousSummaryJson)
      .replace("{INSERT_USER_SYMBOL_JSON}", args.symbolTableJson || "{}")
      .replace("{INSERT_USER_DB_STRUCTURES}", args.dbDefinitionsText || "")
      .replace("{INSERT_TRANSLATED_SCL_CODE_NEW}", args.newSclCode)
      .replace("{INSERT_TRANSLATED_SCL_CODE_OLD}", args.oldSclCode)
      .replace("{INSERT_USER_EDIT_NOTE_OR_EMPTY}", args.userEditNote || "");

    const anthropic = new Anthropic({ apiKey });
    const message = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 8192,
      temperature: 0,
      system: prompt,
      messages: [{ role: "user", content: "Return the updated Functionality Summary JSON now." }],
    });

    const textBlock = message.content.find((b) => b.type === "text");
    if (!textBlock || textBlock.type !== "text") return null;

    const parsed = JSON.parse(stripMarkdownFences(textBlock.text));
    if (!lightValidateSummary(parsed)) return null;

    return parsed;
  } catch (error) {
    console.error("Incremental summary update failed:", error);
    return null;
  }
}

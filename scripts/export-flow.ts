import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "fs";
import { join, resolve, basename } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const OUTPUT_DIR = join(ROOT, "export-flow-output");

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function copyIfExists(src: string, destDir: string, destName?: string) {
  const fullSrc = join(ROOT, src);
  if (existsSync(fullSrc)) {
    const content = readFileSync(fullSrc, "utf-8");
    writeFileSync(join(destDir, destName || basename(src)), content);
    return true;
  }
  return false;
}

function main() {
  console.log("PLCFlow Export Flow");
  console.log("===================");
  console.log(`Output directory: ${OUTPUT_DIR}`);

  ensureDir(OUTPUT_DIR);
  ensureDir(join(OUTPUT_DIR, "prompts"));
  ensureDir(join(OUTPUT_DIR, "verifier-rules"));

  copyIfExists("docs/website_flow.md", OUTPUT_DIR);
  copyIfExists("docs/website_flow.json", OUTPUT_DIR);
  copyIfExists("docs/prompt_manifest.json", OUTPUT_DIR);
  copyIfExists("docs/prompt_manifest.md", OUTPUT_DIR);
  copyIfExists("docs/prompt_optimization_plan.md", OUTPUT_DIR);
  console.log("  Copied website_flow, prompt_manifest, and optimization plan docs");

  const flowJson = JSON.parse(readFileSync(join(ROOT, "docs/website_flow.json"), "utf-8"));

  let promptCount = 0;
  const promptCategories = flowJson.prompt_templates || {};
  for (const [category, files] of Object.entries(promptCategories)) {
    const categoryDir = join(OUTPUT_DIR, "prompts", category);
    ensureDir(categoryDir);
    for (const file of files as string[]) {
      if (copyIfExists(file, categoryDir)) {
        promptCount++;
      }
    }
  }
  console.log(`  Copied ${promptCount} prompt templates`);

  copyIfExists("server/verify/sclDeterministicVerifier.ts", join(OUTPUT_DIR, "verifier-rules"), "sclDeterministicVerifier.ts");
  copyIfExists("server/utils/editFingerprint.ts", join(OUTPUT_DIR, "verifier-rules"), "editFingerprint.ts");
  console.log("  Copied deterministic verifier rules and edit fingerprint");

  const promptDir = join(ROOT, "server/prompts");
  if (existsSync(promptDir)) {
    const allPrompts = readdirSync(promptDir).filter(f => f.endsWith(".prompt") || f.endsWith(".prompt.ts"));
    const extraDir = join(OUTPUT_DIR, "prompts", "all");
    ensureDir(extraDir);
    let extraCount = 0;
    for (const file of allPrompts) {
      const dest = join(extraDir, file);
      if (!existsSync(dest)) {
        writeFileSync(dest, readFileSync(join(promptDir, file), "utf-8"));
        extraCount++;
      }
    }
    if (extraCount > 0) {
      console.log(`  Copied ${extraCount} additional prompt files`);
    }
  }

  const manifest = {
    exported_at: new Date().toISOString(),
    files: [] as string[],
  };

  function listFiles(dir: string, prefix = "") {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        listFiles(join(dir, entry.name), rel);
      } else {
        manifest.files.push(rel);
      }
    }
  }

  listFiles(OUTPUT_DIR);
  writeFileSync(join(OUTPUT_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));

  console.log(`\nExport complete: ${manifest.files.length + 1} files written to ${OUTPUT_DIR}`);
}

main();

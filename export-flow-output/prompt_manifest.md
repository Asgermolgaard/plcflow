# PLCFlow Prompt Manifest

> Auto-generated reference for all prompt templates in the STL→SCL conversion pipeline.
> See `docs/prompt_manifest.json` for the structured version.

## Pipeline Stage Order

| # | Stage | Gate | Description |
|---|-------|------|-------------|
| 1 | `analyze` | — | Data structure analysis from STL code |
| 2 | `translate_raw` | — | Flow1: raw STL → SCL without symbol table |
| 3 | `translate_mixed` | — | Flow2: STL + symbol table → SCL |
| 4 | `translate_full` | — | Flow3: STL + symbol table + DB sources → SCL |
| 5 | `db_convert` | — | DB source → SCL DB declarations (Flow3 only) |
| 6 | `verify_repair_gate1` | Gate1 (Deterministic) | Rule-based SCL verification + LLM repair (≤3 attempts) |
| 7 | `verify_gate2` | Gate2 (Semantic) | LLM-powered semantic verification |
| 8 | `repair_gate2` | Gate2 (Semantic) | LLM-powered minimal-patch repair (≤2 attempts) |
| 9 | `post_translation` | — | Functionality summary generation |
| 10 | `edit_patch` | — | Incremental SCL update via natural-language edit |
| 11 | `post_edit` | — | Incremental summary update after edit |
| 12 | `chat` | — | PLCflow Assistant chatbot |

---

## Flow Definitions

| Flow | Endpoint | Stages Used |
|------|----------|-------------|
| **Flow1** (Translate Raw) | `POST /api/stl/translate-raw` | translate_raw → gate1 → gate2 → post_translation |
| **Flow2** (Translate Mixed) | `POST /api/stl/translate-mixed` | translate_mixed → gate1 → gate2 → post_translation |
| **Flow3** (Translate Full) | `POST /api/stl/translate-full` | db_convert → translate_full → gate1 → gate2 → post_translation |
| **Edit/Update** | `POST /api/scl/update` | edit_patch → gate1 → gate2 → post_edit |
| **Legacy** | `POST /api/convert` | legacy_convert (no verify/repair) |
| **Chat** | `POST /api/chat` | chat |

---

## Analyzer Prompts (Stage: `analyze`)

| Prompt ID | File Path | Loader | Flows |
|-----------|-----------|--------|-------|
| `analyzer_300_1200` | `server/prompts/stl300_scl1200_data_structure.prompt` | `loadWizardPrompt('s7-300','s7-1200','data_structure')` | Flow1/2/3 |
| `analyzer_300_1500` | `server/prompts/stl300_scl1500_data_structure.prompt` | `loadWizardPrompt('s7-300','s7-1500','data_structure')` | Flow1/2/3 |
| `analyzer_400_1200` | `server/prompts/stl400_scl1200_data_structure.prompt` | `loadWizardPrompt('s7-400','s7-1200','data_structure')` | Flow1/2/3 |
| `analyzer_400_1500` | `server/prompts/stl400_scl1500_data_structure.prompt` | `loadWizardPrompt('s7-400','s7-1500','data_structure')` | Flow1/2/3 |

**Inputs**: `stlCode`
**Output**: JSON (data structure + `issues[]`)
**Comment Policy**: none

---

## Translator Prompts — prompt_1 (Stage: `translate_raw`)

| Prompt ID | File Path | Loader | Flows |
|-----------|-----------|--------|-------|
| `translator_prompt1_300_1200` | `server/prompts/stl300_scl1200_prompt_1.prompt` | `loadWizardPrompt('s7-300','s7-1200','prompt_1')` | Flow1 |
| `translator_prompt1_300_1500` | `server/prompts/stl300_scl1500_prompt_1.prompt` | `loadWizardPrompt('s7-300','s7-1500','prompt_1')` | Flow1 |
| `translator_prompt1_400_1200` | `server/prompts/stl400_scl1200_prompt_1.prompt` | `loadWizardPrompt('s7-400','s7-1200','prompt_1')` | Flow1 |
| `translator_prompt1_400_1500` | `server/prompts/stl400_scl1500_prompt_1.prompt` | `loadWizardPrompt('s7-400','s7-1500','prompt_1')` | Flow1 |

**Inputs**: `stlCode`, `{OUTPUT_INSTRUCTIONS_BLOCK}`
**Output**: SCL
**Comment Policy**: dynamic via `{OUTPUT_INSTRUCTIONS_BLOCK}`

---

## Translator Prompts — prompt_2 (Stage: `translate_mixed`)

| Prompt ID | File Path | Loader | Flows |
|-----------|-----------|--------|-------|
| `translator_prompt2_300_1200` | `server/prompts/stl300_scl1200_prompt_2.prompt` | `loadWizardPrompt('s7-300','s7-1200','prompt_2')` | Flow2 |
| `translator_prompt2_300_1500` | `server/prompts/stl300_scl1500_prompt_2.prompt` | `loadWizardPrompt('s7-300','s7-1500','prompt_2')` | Flow2 |
| `translator_prompt2_400_1200` | `server/prompts/stl400_scl1200_prompt_2.prompt` | `loadWizardPrompt('s7-400','s7-1200','prompt_2')` | Flow2 |
| `translator_prompt2_400_1500` | `server/prompts/stl400_scl1500_prompt_2.prompt` | `loadWizardPrompt('s7-400','s7-1500','prompt_2')` | Flow2 |

**Inputs**: `stlCode`, `symbolTableJson`, `{OUTPUT_INSTRUCTIONS_BLOCK}`, `{ISSUES_JSON}`
**Output**: SCL
**Comment Policy**: dynamic via `{OUTPUT_INSTRUCTIONS_BLOCK}`

---

## Translator Prompts — prompt_3 (Stage: `translate_full`)

| Prompt ID | File Path | Loader | Flows |
|-----------|-----------|--------|-------|
| `translator_prompt3_300_1200` | `server/prompts/stl300_scl1200_prompt_3.prompt` | `loadWizardPrompt('s7-300','s7-1200','prompt_3')` | Flow3 |
| `translator_prompt3_300_1500` | `server/prompts/stl300_scl1500_prompt_3.prompt` | `loadWizardPrompt('s7-300','s7-1500','prompt_3')` | Flow3 |
| `translator_prompt3_400_1200` | `server/prompts/stl400_scl1200_prompt_3.prompt` | `loadWizardPrompt('s7-400','s7-1200','prompt_3')` | Flow3 |
| `translator_prompt3_400_1500` | `server/prompts/stl400_scl1500_prompt_3.prompt` | `loadWizardPrompt('s7-400','s7-1500','prompt_3')` | Flow3 |

**Inputs**: `stlCode`, `symbolTableJson`, `dbStructuresJson`, `{OUTPUT_INSTRUCTIONS_BLOCK}`, `{ISSUES_JSON}`
**Output**: SCL
**Comment Policy**: dynamic via `{OUTPUT_INSTRUCTIONS_BLOCK}`

---

## DB Translator Prompts (Stage: `db_convert`)

| Prompt ID | File Path | Loader | Flows |
|-----------|-----------|--------|-------|
| `db_translator_300_1200` | `server/prompts/stl300_scl1200_db_translator.prompt` | `loadWizardPrompt('s7-300','s7-1200','db_translator')` | Flow3 |
| `db_translator_300_1500` | `server/prompts/stl300_scl1500_db_translator.prompt` | `loadWizardPrompt('s7-300','s7-1500','db_translator')` | Flow3 |
| `db_translator_400_1200` | `server/prompts/stl400_scl1200_db_translator.prompt` | `loadWizardPrompt('s7-400','s7-1200','db_translator')` | Flow3 |
| `db_translator_400_1500` | `server/prompts/stl400_scl1500_db_translator.prompt` | `loadWizardPrompt('s7-400','s7-1500','db_translator')` | Flow3 |

**Inputs**: `dbSourceCode`, `symbolTableJson`
**Output**: SCL (DB declarations)
**Comment Policy**: none

---

## Verify & Repair Prompts

### Gate 1 — Deterministic Repair (Stage: `verify_repair_gate1`)

| Prompt ID | File Path | Loader | Flows |
|-----------|-----------|--------|-------|
| `deterministic_repair` | `server/prompts/sclDeterministicRepair.ts` | `import { SCL_DETERMINISTIC_REPAIR_SYSTEM_PROMPT }` | Flow1/2/3, Edit/Update |

**Inputs**: `{ORIGINAL_STL}`, `{DATA_STRUCTURE_JSON}`, `{DB_SOURCES_JSON}`, `{BROKEN_SCL}`, `{DETERMINISTIC_REPORT_JSON}`, `{COMMENT_POLICY_JSON}`
**Output**: SCL (patched)
**Comment Policy**: respects `COMMENT_POLICY_JSON`
**Edit flow**: `EDIT_INTENT_BLOCK` appended at runtime by `sclDeterministicLoop.ts` when `userEditRequest` is present (not a template placeholder)

### Gate 2 — Semantic Verifier (Stage: `verify_gate2`)

| Prompt ID | File Path | Loader | Flows |
|-----------|-----------|--------|-------|
| `universal_llm_verifier` | `server/prompts/universalLlmVerifier.prompt.ts` | `import { UNIVERSAL_LLM_VERIFIER_PROMPT }` | Flow1/2/3, Edit/Update |

**Inputs**: `{INSERT_CONTEXT_META_JSON}`, `{OUTPUT_INSTRUCTIONS_BLOCK}`, `{INSERT_USER_SYMBOL_JSON}`, `{INSERT_USER_DB_STRUCTURES}`, `{INSERT_RAW_STL_CODE}`, `{INSERT_CURRENT_SCL_CODE}`
**Output**: JSON (`LlmVerifyResult`: `ok`, `errors[]`, `warnings[]`)
**Comment Policy**: reads `CONTEXT_META_JSON` and `OUTPUT_INSTRUCTIONS_BLOCK`
**Edit flow**: receives `USER_EDIT_REQUEST` context

### Gate 2 — Universal Repair Agent (Stage: `repair_gate2`)

| Prompt ID | File Path | Loader | Flows |
|-----------|-----------|--------|-------|
| `universal_repair_agent` | `server/prompts/universalRepairAgent.prompt.ts` | `import { UNIVERSAL_REPAIR_PROMPT }` | Flow1/2/3, Edit/Update |

**Inputs**: `{INSERT_CONTEXT_META_JSON}`, `{OUTPUT_INSTRUCTIONS_BLOCK}`, `{INSERT_USER_SYMBOL_JSON}`, `{INSERT_USER_DB_STRUCTURES}`, `{INSERT_RAW_STL_CODE}`, `{INSERT_CURRENT_SCL_CODE}`, `{INSERT_LLM_VERIFIER_JSON}`
**Output**: SCL (patched)
**Comment Policy**: respects `OUTPUT_INSTRUCTIONS_BLOCK`
**Edit flow**: receives `EDIT_INTENT` block + `EDIT_REVERTED_BY_REPAIR` when fingerprint fails

---

## Post-Translation Prompts

| Prompt ID | Stage | File Path | Loader | Flows |
|-----------|-------|-----------|--------|-------|
| `functionality_summary` | `post_translation` | `server/prompts/functionality_summary.prompt` | `resolvePromptPath(...)` in `functionalitySummary.ts` | Flow1/2/3 |
| `incremental_update_scl` | `edit_patch` | `server/prompts/incremental_update_scl.prompt` | `resolvePromptPath(...)` in `routes.ts` | Edit/Update |
| `incremental_update_summary` | `post_edit` | `server/prompts/incremental_update_summary.prompt` | `resolvePromptPath(...)` in `functionalitySummary.ts` | Edit/Update |

---

## Chat Prompt

| Prompt ID | Stage | File Path | Loader | Flows |
|-----------|-------|-----------|--------|-------|
| `plcflow_assistant` | `chat` | `server/prompts/plcflow_assistant.prompt` | `resolvePromptPath(...)` in `routes.ts` | Chat |

---

## Legacy Prompts

| Prompt ID | File Path | Loader | Flows |
|-----------|-----------|--------|-------|
| `legacy_300_1500` | `server/prompts/s7_300_to_1500.prompt` | `loadPrompt('s7-300','s7-1500')` | Legacy /api/convert |
| `legacy_300_1200` | `server/prompts/s7_300_to_1200.prompt` | `loadPrompt('s7-300','s7-1200')` | Legacy /api/convert |
| `legacy_400_1500` | `server/prompts/s7_400_to_1500.prompt` | `loadPrompt('s7-400','s7-1500')` | Legacy /api/convert |
| `legacy_400_1200` | `server/prompts/s7_400_to_1200.prompt` | `loadPrompt('s7-400','s7-1200')` | Legacy /api/convert |

---

## Comment Policy Modes

| Mode | Description |
|------|-------------|
| `dynamic_via_OUTPUT_INSTRUCTIONS_BLOCK` | Comment toggles (H, ?, !, S) injected via `{OUTPUT_INSTRUCTIONS_BLOCK}` placeholder. Built by `buildOutputInstructionsBlock()` in `routes.ts`. |
| `respects_COMMENT_POLICY_JSON` | Repair prompt reads `COMMENT_POLICY_JSON` to know if comments are allowed. |
| `reads_CONTEXT_META_JSON_and_OUTPUT_INSTRUCTIONS_BLOCK` | Verifier reads both context and output instructions to check comment compliance. |
| `embedded_in_prompt` | Legacy prompts have comment rules hardcoded in the template. |
| `none` | Prompt does not interact with comment policy. |

---

## Key Files for Safe Prompt Modification

| Purpose | File Path |
|---------|-----------|
| Prompt loader (wizard) | `server/routes.ts` → `loadWizardPrompt()` |
| Prompt loader (legacy) | `server/routes.ts` → `loadPrompt()` |
| Path resolver | `server/routes.ts` → `resolvePromptPath()` |
| Template renderer | `server/utils/renderPrompt.ts` → `renderPrompt()` |
| Comment builder | `server/routes.ts` → `buildOutputInstructionsBlock()` |
| Deterministic verifier rules | `server/verify/sclDeterministicVerifier.ts` |
| Edit fingerprint | `server/utils/editFingerprint.ts` |
| SCL sanitizer | `server/utils/sanitizeSclOutput.ts` |
| Comment prefs | `server/utils/commentPrefs.ts` |

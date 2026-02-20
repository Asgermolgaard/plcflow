# PLCFlow Prompt Optimization Plan

> Step-by-step guide for setting up systematic prompt optimization using evaluation datasets and automated grading.

## Table of Contents

1. [Overview](#overview)
2. [Recommended Datasets](#recommended-datasets)
3. [Row Schemas](#row-schemas)
4. [Graders](#graders)
5. [Optimization Priority](#optimization-priority)
6. [Setup Instructions](#setup-instructions)

---

## Overview

PLCFlow has **31 prompt templates** across 12 pipeline stages (see `docs/prompt_manifest.json`). Optimization should focus on the prompts with the highest impact on output quality and the most room for improvement.

The pipeline has two built-in quality gates:
- **Gate 1 (Deterministic)**: Rule-based checks with automated LLM repair (up to 3 iterations)
- **Gate 2 (Semantic)**: LLM-powered semantic verification with LLM repair (up to 2 iterations)

Reducing repair iterations directly reduces latency and API cost. Therefore, **improving first-pass translation quality** is the highest-leverage optimization.

---

## Recommended Datasets

### Dataset 1: `translator` (Highest Priority)

Tests the core STL→SCL translation prompts (prompt_1, prompt_2, prompt_3).

**Purpose**: Measure first-pass translation quality before any verify/repair loops.

**Row schema**:
```jsonl
{
  "id": "txl_001",
  "dataset": "translator",
  "prompt_id": "translator_prompt2_300_1500",
  "source_cpu": "s7-300",
  "target_cpu": "s7-1500",
  "stl_input": "FUNCTION_BLOCK FB10\nVAR_INPUT\n  Start : BOOL;\nEND_VAR\n...",
  "symbol_table_json": "{\"I0.0\": {\"name\": \"Start\", \"type\": \"BOOL\"}}",
  "db_structures_json": "[]",
  "issues_json": "[]",
  "comment_prefs": {"H": true, "Q": true, "W": false, "S": false},
  "expected_scl": "FUNCTION_BLOCK \"FB10\"\nVAR_INPUT\n  Start : Bool;\nEND_VAR\n...",
  "expected_properties": {
    "no_stl_leak": true,
    "no_markdown_fence": true,
    "iec_timers_only": true,
    "no_s5t_literals": true,
    "comment_policy_respected": true
  }
}
```

**Fields**:
| Field | Type | Description |
|-------|------|-------------|
| `id` | string | Unique row identifier |
| `dataset` | string | Always `"translator"` |
| `prompt_id` | string | Which prompt template to test (from manifest) |
| `source_cpu` / `target_cpu` | string | Conversion path (e.g., `s7-300` → `s7-1500`) |
| `stl_input` | string | Raw STL code |
| `symbol_table_json` | string | JSON symbol table (may be `"{}"`) |
| `db_structures_json` | string | JSON DB structures (may be `"[]"`) |
| `issues_json` | string | Analyzer issues (may be `"[]"`) |
| `comment_prefs` | object | Comment toggle state `{H, Q, W, S}` |
| `expected_scl` | string | Gold-standard SCL output |
| `expected_properties` | object | Boolean properties the output must satisfy |

**Recommended size**: 50–100 rows covering timer conversions, counter patterns, jump/label patterns, DB access, and pointer arithmetic.

---

### Dataset 2: `repair` (Medium Priority)

Tests the deterministic repair and universal repair prompts.

**Purpose**: Measure repair quality — does the repair fix the flagged issue without introducing new ones?

**Row schema**:
```jsonl
{
  "id": "rep_001",
  "dataset": "repair",
  "repair_type": "deterministic",
  "prompt_id": "deterministic_repair",
  "original_stl": "...",
  "broken_scl": "FUNCTION_BLOCK \"FB10\"\n```\nVAR_INPUT...",
  "deterministic_report_json": "{\"errors\": [{\"code\": \"MARKDOWN_FENCE\", ...}], \"warnings\": []}",
  "comment_policy_json": "{\"mode\": \"selective\", \"H\": true, \"Q\": false}",
  "expected_scl": "FUNCTION_BLOCK \"FB10\"\nVAR_INPUT...",
  "expected_errors_fixed": ["MARKDOWN_FENCE"],
  "expected_no_new_errors": true
}
```

**Fields**:
| Field | Type | Description |
|-------|------|-------------|
| `repair_type` | `"deterministic"` or `"semantic"` | Which repair prompt is being tested |
| `broken_scl` | string | SCL code with known issues |
| `deterministic_report_json` | string | Verifier report (Gate1) |
| `comment_policy_json` | string | Active comment policy |
| `expected_errors_fixed` | string[] | Error codes that must be resolved |
| `expected_no_new_errors` | boolean | Whether output must be clean |

**Recommended size**: 30–50 rows with a mix of error codes (MARKDOWN_FENCE, STL_LEAK, COMMENTS_FORBIDDEN, TIMER_CALL_IN_IF, S5T_LITERAL_IN_SCL, etc.)

---

### Dataset 3: `edit-repair` (Medium Priority)

Tests the edit/update flow — can the system apply a user's natural-language edit without the repair pipeline reverting it?

**Purpose**: Measure edit preservation through the verify/repair pipeline.

**Row schema**:
```jsonl
{
  "id": "edt_001",
  "dataset": "edit-repair",
  "prompt_id": "incremental_update_scl",
  "pre_edit_scl": "FUNCTION_BLOCK \"FB10\"\nVAR\n  Timer1 : TON;\nEND_VAR\n...",
  "change_request": "Change Timer1 from TON to TOF",
  "symbol_table_json": "{}",
  "target_cpu": "s7-1500",
  "expected_post_edit_scl": "FUNCTION_BLOCK \"FB10\"\nVAR\n  Timer1 : TOF;\nEND_VAR\n...",
  "expected_fingerprint_patterns": ["TOF", "Timer1"],
  "expected_edit_preserved_after_repair": true
}
```

**Fields**:
| Field | Type | Description |
|-------|------|-------------|
| `pre_edit_scl` | string | SCL before the edit |
| `change_request` | string | Natural-language edit instruction |
| `expected_post_edit_scl` | string | Expected SCL after the edit |
| `expected_fingerprint_patterns` | string[] | Patterns that must survive repair |
| `expected_edit_preserved_after_repair` | boolean | True if edit should not be reverted |

**Recommended size**: 20–40 rows covering timer changes, variable renames, logic modifications, and comment additions.

---

## Graders

### Grader 1: `gate1_deterministic`

Runs `verifySclDeterministic()` from `server/verify/sclDeterministicVerifier.ts` on the model output.

| Check | Pass Condition |
|-------|---------------|
| `MARKDOWN_FENCE` | No triple backticks in output |
| `COMMENTS_FORBIDDEN` | Zero comments when policy says no_comments |
| `STL_LEAK` | No STL mnemonics (A, AN, O, ON, L, T, JCN, etc.) |
| `SELF_ASSIGNMENT` | No `x := x;` patterns |
| `ASSIGN_TO_INPUT` | No assignments to VAR_INPUT members |
| `TIMER_CALL_IN_IF` | Timer instances called at top level, not inside IF |
| `S5T_LITERAL_IN_SCL` | No S5T# literals in output |
| `FORBIDDEN_LEGACY_TIMER` | No S_ODT, S_OFFDT, etc. |
| `FAKE_TIMER_COUNTDOWN` | No manual countdown patterns |
| `TIMER_ET_TYPE_MISMATCH` | ET output matches declared TIME type |

**Scoring**: Binary pass/fail per check → aggregate error count.

### Grader 2: `gate2_semantic`

Runs `llmVerifyUniversal()` from `server/verify/llmUniversalVerifier.ts` on the model output.

| Category | What It Checks |
|----------|---------------|
| Logic fidelity | RLO_GROUPING_MISMATCH, JUMP_SEMANTICS_MISMATCH, TAK_SEMANTICS_MISMATCH |
| Timer/Counter | TIMER_NOT_CALLED_EACH_SCAN, COUNTER_SEMANTICS_MISMATCH |
| Data mapping | ARRAY_MAPPING_NOT_PROVABLE, ARRAY_STRIDE_MISMATCH, POINTER_SEMANTICS_LOST |
| Symbol fidelity | INVENTED_SYMBOL, DB_MEMBER_NOT_FOUND |

**Scoring**: Count of ERROR-severity issues. WARNs counted separately.

### Grader 3: `comment_policy`

Checks that the output respects the active comment toggles.

| Toggle | Rule |
|--------|------|
| H=off | No `// ===` section headers |
| ?=off | No `// ?` logic explanations |
| !=off | No `// WARN:` or `// ASSUME:` comments |
| S=off | No `// STL:` original code comments |
| All off | Zero `//` and zero `(* *)` |

**Scoring**: Binary pass/fail.

### Grader 4: `forbidden_tokens`

Quick regex scan for tokens that must never appear in valid SCL output.

| Token Pattern | Reason |
|---------------|--------|
| `` ``` `` | Markdown fences |
| `S5T#` | Legacy timer literals |
| `S_ODT\|S_OFFDT\|S_PEXT\|S_PULSE\|S_ODTS` | Forbidden legacy timer ops |
| `^A \|^AN \|^O \|^ON \|^L \|^T \|^JCN \|^JU ` | STL mnemonic leaks |

**Scoring**: Count of matches (should be 0).

### Grader 5: `type_rules`

Validates that user-specified symbol types are respected.

| Rule | Description |
|------|-------------|
| Symbol type preservation | If user set `MD20 = TIME`, output must use `TIME` not `DINT` |
| IEC timer types | All timers must be `TON`, `TOF`, or `TP` |
| No S5TIME | No `S5TIME` type in output declarations |

**Scoring**: Binary pass/fail per rule.

### Grader 6: `edit_preservation` (edit-repair dataset only)

Checks that the user's edit intent survived the repair pipeline.

| Rule | Description |
|------|-------------|
| Fingerprint match | >50% of expected patterns present in final output |
| No snap-back | Edit not reverted to pre-edit state |

**Scoring**: Fingerprint match percentage.

---

## Optimization Priority

| Priority | Prompt(s) | Why |
|----------|-----------|-----|
| **1 (Highest)** | `translator_prompt2_*` (4 variants) | Most-used path (Flow2). Symbol table + STL. First-pass quality directly reduces repair iterations. |
| **2** | `translator_prompt3_*` (4 variants) | Second-most-used path (Flow3). Full context with DB structures. |
| **3** | `deterministic_repair` | Single prompt, used by all flows. Reducing repair iterations saves cost. |
| **4** | `universal_repair_agent` | Single prompt, used by all flows. Harder repairs with semantic context. |
| **5** | `translator_prompt1_*` (4 variants) | Raw translation without symbol table. Less common but still important. |
| **6** | `universal_llm_verifier` | Reducing false positives avoids unnecessary repair cycles. |
| **7** | `incremental_update_scl` | Edit quality directly impacts user experience. |
| **8** | `analyzer_*` | Data structure analysis. Errors here cascade through the whole pipeline. |
| **9** | `functionality_summary` | User-facing summary quality. Lower priority since it doesn't affect SCL output. |

**Rationale**: Optimize the "hot path" first. Most users go through Flow2 (translate-mixed), so `prompt_2` variants see the most traffic. Each prompt_2 improvement that passes Gate1 on first try saves 1–3 LLM repair calls.

---

## Setup Instructions

### Step 1: Export Prompt Templates

```bash
npx tsx scripts/export-flow.ts
```

This copies all prompts, verifier rules, and flow docs to `export-flow-output/`.

### Step 2: Generate Evaluation Rows

```bash
npx tsx scripts/generate_eval_rows.ts
```

This creates example JSONL files in `eval-datasets/`:
- `eval-datasets/translator.jsonl`
- `eval-datasets/repair.jsonl`
- `eval-datasets/edit-repair.jsonl`

### Step 3: Build Full Dataset

Expand the example rows by:
1. Collecting real STL inputs from production usage (anonymized)
2. Running each through the pipeline to capture intermediate artifacts
3. Having a domain expert validate the gold-standard SCL outputs
4. Adding edge cases: empty inputs, very large files, unusual timer patterns

### Step 4: Configure Graders

Each grader maps to an existing PLCFlow module:

| Grader | Implementation Source |
|--------|---------------------|
| `gate1_deterministic` | `server/verify/sclDeterministicVerifier.ts` → `verifySclDeterministic()` |
| `gate2_semantic` | `server/verify/llmUniversalVerifier.ts` → `llmVerifyUniversal()` |
| `comment_policy` | `server/utils/sanitizeSclOutput.ts` + regex checks |
| `forbidden_tokens` | Regex scan (see patterns above) |
| `type_rules` | `server/verify/sclDeterministicVerifier.ts` → `TIMER_ET_TYPE_MISMATCH` check |
| `edit_preservation` | `server/utils/editFingerprint.ts` → `verifyEditFingerprint()` |

### Step 5: Run Optimization Loop

1. Pick the highest-priority prompt (start with `translator_prompt2_300_1500`)
2. Run the dataset through the current prompt → collect baseline scores
3. Iterate on the prompt template, re-running the dataset after each change
4. Accept changes that improve grader scores without regressing others
5. Move to the next prompt in priority order

### Step 6: Validate End-to-End

After optimizing individual prompts, run full pipeline tests:
1. STL input → analyze → translate → gate1 → gate2 → summary
2. Measure: first-pass gate1 pass rate, total repair iterations, gate2 pass rate
3. Compare against pre-optimization baseline

---

## File Reference

| File | Purpose |
|------|---------|
| `docs/prompt_manifest.json` | Structured prompt catalog |
| `docs/prompt_manifest.md` | Human-readable prompt catalog |
| `docs/prompt_optimization_plan.md` | This file |
| `docs/website_flow.md` | Full website flow documentation |
| `docs/website_flow.json` | Structured flow JSON |
| `scripts/export-flow.ts` | Export all flow docs + prompts |
| `scripts/generate_eval_rows.ts` | Generate example JSONL evaluation rows |
| `server/verify/sclDeterministicVerifier.ts` | Gate1 verifier (grader source) |
| `server/verify/llmUniversalVerifier.ts` | Gate2 verifier (grader source) |
| `server/utils/editFingerprint.ts` | Edit fingerprint (grader source) |
| `server/utils/sanitizeSclOutput.ts` | SCL sanitizer |

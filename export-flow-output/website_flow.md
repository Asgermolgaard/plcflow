# PLCFlow Website Flow Summary

## Overview

PLCFlow is a web-based tool that converts Siemens STL (Statement List) PLC code to SCL (Structured Control Language) using AI-powered conversion via the Anthropic Claude API. The application supports all 4 conversion paths: S7-300/S7-400 STL to S7-1200/S7-1500 SCL.

---

## Conversion Flows

### Flow 1 — Raw/Blind Translation (Path 1)
- User uploads STL code
- No symbol table provided
- System translates STL → SCL using `prompt_1` template
- Gate 1: Deterministic verifier + repair (up to 3 attempts)
- Gate 2: Semantic (LLM) verifier + universal repair (up to 2 attempts)
- Functionality Summary generated from final SCL

### Flow 2 — Symbol Table Translation (Path 2)
- User uploads STL code
- User provides or edits a Symbol Table (address → name + type mappings)
- System translates STL → SCL using `prompt_2` template with symbol table context
- Gate 1: Deterministic verifier + repair (up to 3 attempts)
- Gate 2: Semantic (LLM) verifier + universal repair (up to 2 attempts)
- Functionality Summary generated from final SCL

### Flow 3 — Full Translation with DB Variables (Path 3)
- User uploads STL code
- User provides Symbol Table + DB variable definitions (source code of Data Blocks)
- System translates main code + each DB separately
- Gate 1: Deterministic verifier + repair (up to 3 attempts)
- Gate 2: Semantic (LLM) verifier + universal repair (up to 2 attempts)
- Functionality Summary generated from final SCL

---

## Edit / Update SCL Flow

After any flow completes, user can "Edit / Update SCL":

1. User enters a text change request describing desired modification
2. System applies minimal patch to existing SCL via `incremental_update_scl.prompt`
3. **Edit Intent Injection**: User's edit request is threaded through entire pipeline
4. Gate 1: Deterministic verifier + deterministic repair (with EDIT_INTENT block)
5. Gate 2: Semantic verifier + universal repair (with EDIT_INTENT block)
6. **Edit Fingerprint Check**: After each repair, system verifies user's edit was preserved
7. If edit was reverted → `EDIT_REVERTED_BY_REPAIR` error triggers re-repair
8. Functionality Summary updated incrementally
9. Output preserves comment policy toggles

---

## Verification Gates

### Gate 1 — Deterministic Verifier + Repair Loop
- **File**: `server/verify/sclDeterministicVerifier.ts`
- **Repair**: `server/prompts/sclDeterministicRepair.ts`
- **Loop**: `server/verify/sclDeterministicLoop.ts` (up to 3 attempts)
- **Checks**:
  - MARKDOWN_FENCE
  - COMMENTS_FORBIDDEN
  - STL_LEAK
  - SELF_ASSIGNMENT
  - ASSIGN_TO_INPUT
  - TIMER_CALL_IN_IF
  - TIMER_PROPERTY_ASSIGN
  - S5T_LITERAL_IN_SCL
  - FORBIDDEN_LEGACY_TIMER
  - FAKE_TIMER_COUNTDOWN
  - TIMER_ET_TYPE_MISMATCH (respects user-defined symbol types)

### Gate 2 — Semantic (LLM) Verifier + Universal Repair
- **Verifier**: `server/verify/llmUniversalVerifier.ts`
- **Repair**: `server/verify/llmUniversalRepair.ts`
- **Orchestrator**: `server/verify/verifyRepairSemanticLoop.ts`
- **Max semantic repair attempts**: 2
- **Context modes**: PRIMITIVE, SYMBOLS, STRUCTURED
- **Checks**:
  - RLO_GROUPING_MISMATCH
  - JUMP_SEMANTICS_MISMATCH
  - TAK_SEMANTICS_MISMATCH
  - TIMER_NOT_CALLED_EACH_SCAN
  - COUNTER_PROPERTY_ASSIGN
  - COUNTER_SEMANTICS_MISMATCH
  - ARRAY_MAPPING_NOT_PROVABLE
  - ARRAY_STRIDE_MISMATCH
  - POINTER_SEMANTICS_LOST
  - INVENTED_SYMBOL
  - DB_MEMBER_NOT_FOUND
  - EDIT_REVERTED_BY_REPAIR (edit flow only)

---

## Comment Toggles

Four configurable comment toggles (stored in localStorage as `plcflow_comment_prefs_v3`):

| Toggle | Prefix | Description |
|--------|--------|-------------|
| H | `// H:` | Section headers |
| ? | `// ?:` | Logic explanations |
| ! | `// !:` | Warnings & assumptions |
| S | `// S:` | Original STL as comments |

- When ALL toggles OFF → STRICT SILENCE mode (zero comments in output)
- When any toggle ON → only those prefixed comments appear
- Post-processing: `sanitizeSclOutput()` strips comments not matching enabled prefixes

---

## Edit Intent Injection (Edit Flow Only)

When user submits an edit/update request:

1. `userEditRequest` is captured from the change request text
2. Threaded through: routes → `verifyRepairSemanticLoop` → `verifyRepairDeterministicLoop` → repair prompts
3. Both repair prompts receive an `EDIT_INTENT` block:
   - `user_request`: exact user edit text
   - `do_not_revert`: true
   - `preserve_user_patch`: prefer keeping user's change
   - `allowed_changes`: minimal changes only
   - `priority_order`: 1) hard rules, 2) user edit, 3) everything else
4. Semantic verifier receives `USER_EDIT_REQUEST` as context to avoid flagging intended changes

### Edit Fingerprint Invariant
- **File**: `server/utils/editFingerprint.ts`
- Computes fingerprint from diff between pre-edit and post-edit SCL
- After each repair, verifies fingerprint patterns are preserved
- If >50% of key patterns missing → `EDIT_REVERTED_BY_REPAIR` error
- Forces re-repair with instruction to restore user's edit

---

## Retry & Concurrency Infrastructure

- **Central Wrapper**: `server/utils/anthropicClient.ts`
- All Anthropic API calls route through `callAnthropicWithBackoff()`
- **Retry Policy**: Exponential backoff with jitter on HTTP 429/503/529/5xx
- **Config (env vars)**: `LLM_MAX_ATTEMPTS` (default 6), `LLM_BASE_DELAY_MS` (default 250), `LLM_MAX_DELAY_MS` (default 8000), `LLM_CONCURRENCY` (default 4)
- Overload retries do NOT consume repair loop attempt counters

---

## Functionality Summary

After translation, generates a JSON-based summary with sections:
- `overview`, `sequences`, `outputs`, `timers`, `data_blocks`, `safety_and_interlocks`, `assumptions`, `warnings`

Updated incrementally after each edit/update operation.

---

## Stripe Pricing & Credits

- Mode: LIVE (USD)
- Dynamic pricing from Stripe
- 1 credit per translation or edit operation
- Webhook: `POST /api/stripe/webhook`

---

## Data Flow Diagram

```
User STL Input
    │
    ├── Flow 1 (raw) ──────────────────┐
    ├── Flow 2 (+ symbol table) ───────┤
    └── Flow 3 (+ symbol table + DBs) ─┤
                                       │
                                 LLM Translation
                                       │
                              ┌────────┴────────┐
                              │  Gate 1:         │
                              │  Deterministic   │
                              │  Verify + Repair │
                              │  (up to 3x)      │
                              └────────┬────────┘
                                       │
                              ┌────────┴────────┐
                              │  Gate 2:         │
                              │  Semantic (LLM)  │
                              │  Verify + Repair │
                              │  (up to 2x)      │
                              └────────┬────────┘
                                       │
                              Functionality Summary
                                       │
                                  Final SCL Output
                                       │
                              ┌────────┴────────┐
                              │  Edit / Update   │
                              │  (with Edit      │
                              │   Intent Inject) │
                              └─────────────────┘
```

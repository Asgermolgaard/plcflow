# plcflow

## Overview

plcflow is a web-based tool that converts Siemens STL (Statement List) PLC code to SCL (Structured Control Language) using AI-powered conversion via the Anthropic Claude API. The application supports all 4 conversion paths: S7-300/S7-400 STL to S7-1200/S7-1500 SCL. It provides a clean, developer-tool-inspired interface optimized for automation engineers who need to migrate legacy PLC code to modern formats.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state and async data fetching
- **Styling**: Tailwind CSS with shadcn/ui component library (New York style variant)
- **Build Tool**: Vite with React plugin
- **Component Pattern**: Radix UI primitives wrapped with custom styling for accessible, composable components

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ESM modules
- **API Design**: RESTful endpoints under `/api/*` prefix
- **Development Server**: Vite dev server with HMR proxied through Express
- **Production Build**: esbuild bundles server code, Vite builds client assets

### Data Storage
- **ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Location**: `shared/schema.ts` for shared type definitions
- **Current Storage**: In-memory storage implementation (`MemStorage` class) with interface for future database integration
- **Session Management**: Prepared for PostgreSQL-backed sessions via `connect-pg-simple`

### Code Organization
```
├── client/           # React frontend application
│   └── src/
│       ├── components/ui/  # shadcn/ui components
│       ├── pages/          # Route components
│       ├── hooks/          # Custom React hooks
│       └── lib/            # Utilities and query client
├── server/           # Express backend
│   ├── routes.ts     # API route definitions
│   ├── storage.ts    # Data storage abstraction
│   └── static.ts     # Static file serving
├── shared/           # Shared types and schemas
└── migrations/       # Drizzle database migrations
```

### Retry & Concurrency Infrastructure
- **Central Wrapper**: `server/utils/anthropicClient.ts` - All Anthropic API calls route through `callAnthropicWithBackoff()`
- **Retry Policy**: Exponential backoff with jitter on HTTP 429/503/529/5xx and `overloaded_error`
- **Config (env vars)**: `LLM_MAX_ATTEMPTS` (default 6), `LLM_BASE_DELAY_MS` (default 250), `LLM_MAX_DELAY_MS` (default 8000), `LLM_CONCURRENCY` (default 4)
- **Concurrency Limiter**: Global semaphore caps parallel model calls to `LLM_CONCURRENCY`
- **Separation from repair loops**: Overload retries do NOT consume deterministic or semantic repair loop attempt counters
- **Error surfacing**: Exhausted retries throw with `request_id` attached; routes return 503 with `request_id` to frontend

### Key Design Decisions
1. **Monorepo Structure**: Client and server colocated with shared types for end-to-end type safety
2. **Path Aliases**: `@/*` for client, `@shared/*` for shared code
3. **API Request Pattern**: Centralized `apiRequest` function with error handling in `queryClient.ts`
4. **Dynamic Prompt Architecture**: STL-to-SCL conversion uses source/target-specific prompts loaded dynamically based on conversion path (e.g., `stl300_scl1500_prompt_2.prompt`)
5. **Comment Selection System**: Four configurable comment toggles (H=Section headers, ?=Logic explanations, !=Warnings & assumptions, S=Original STL) control SCL output. Preferences stored in localStorage with key "plcflow_comment_prefs_v3".
6. **Converter Auto-Save**: Full converter state (STL input, SCL output, source/target selection, symbol table edits, functionality summary, DB handling choice, etc.) is automatically persisted to localStorage under key "plcflow_converter_state_v1". State restores on page revisit. Cleared on "Clear All".
7. **DB Handling Option**: 3-choice radio in the Data Variables modal (localStorage key "plcflow_db_handling_v2"):
   - "unchanged" → Keep Data Blocks unchanged (no DB conversion, SCL uses DBW/DBD/DBX offsets). Routes to translate-mixed (Path 2).
   - "classic" → Generate DBs with Classic layout (optimized access = FALSE). Routes to translate-full (Path 3).
   - "optimized" → Generate DBs with Optimized layout (optimized access = TRUE, recommended). Routes to translate-full (Path 3).

### Comment System Architecture
- **UI Component**: `CommentSquares.tsx` - Four toggle buttons (H, ?, !, S) for selecting comment types
- **Comment Preferences**: Stored in `client/src/lib/commentPrefs.ts` and `server/utils/commentPrefs.ts`
- **Output Instructions**: Dynamic prompt injection via `{OUTPUT_INSTRUCTIONS_BLOCK}` placeholder in all translation prompts
- **Warnings/Assumptions Flow**: 
  1. Data Structure analyzer outputs `issues[]` array with WARN/ASSUME entries
  2. Issues are carried from analyze step to translation endpoints
  3. When "!" toggle is enabled, issues are injected via `{ISSUES_JSON}` placeholder
  4. Translation places `// WARN:` and `// ASSUME:` comments near affected code based on anchors
- **Post-processing**: `sanitizeSclOutput()` strips comments not matching enabled prefixes

### Two-Stage Verify+Repair Pipeline
After LLM translation, all SCL output goes through a two-stage verification pipeline orchestrated by `server/verify/verifyRepairSemanticLoop.ts`:

**Stage 1 — Deterministic Verify+Repair Loop** (fast, rule-based):
- **Verifier**: `server/verify/sclDeterministicVerifier.ts` - Checks for common SCL errors
- **Repair Prompt**: `server/prompts/sclDeterministicRepair.ts` - LLM prompt to fix issues
- **Loop Orchestrator**: `server/verify/sclDeterministicLoop.ts` - Runs verify→repair up to 3 times
- **Checks**: MARKDOWN_FENCE, COMMENTS_FORBIDDEN, STL_LEAK, SELF_ASSIGNMENT, ASSIGN_TO_INPUT, TIMER_CALL_IN_IF, TIMER_PROPERTY_ASSIGN, S5T_LITERAL_IN_SCL, FORBIDDEN_LEGACY_TIMER, FAKE_TIMER_COUNTDOWN, TIMER_ET_TYPE_MISMATCH

**Stage 2 — Universal LLM Semantic Verify+Repair** (deep, LLM-powered):
- **LLM Verifier**: `server/verify/llmUniversalVerifier.ts` - Semantic verification using `server/prompts/universalLlmVerifier.prompt.ts`
- **LLM Repair**: `server/verify/llmUniversalRepair.ts` - Minimal-patch repair using `server/prompts/universalRepairAgent.prompt.ts`
- **Prompt Renderer**: `server/utils/renderPrompt.ts` - Replaces placeholders in prompt templates
- **Semantic Checks**: RLO_GROUPING_MISMATCH, JUMP_SEMANTICS_MISMATCH, TAK_SEMANTICS_MISMATCH, TIMER_NOT_CALLED_EACH_SCAN, COUNTER_PROPERTY_ASSIGN, COUNTER_SEMANTICS_MISMATCH, ARRAY_MAPPING_NOT_PROVABLE, ARRAY_STRIDE_MISMATCH, POINTER_SEMANTICS_LOST, INVENTED_SYMBOL, DB_MEMBER_NOT_FOUND, etc.
- **Max semantic repair attempts**: 2 (each attempt re-runs deterministic loop + LLM verifier)
- **Context modes**: PRIMITIVE (translate-raw), SYMBOLS (translate-mixed), STRUCTURED (translate-full)
- **Debug logging**: Enabled via `DEBUG_LLM=true` env var

**Wrapper Function**: `verifyRepairSemanticLoop()` in `server/verify/verifyRepairSemanticLoop.ts`
- All 4 translation/update endpoints call this single wrapper
- Accepts same args as deterministic loop + extra fields: `contextMetaJson`, `outputInstructionsBlock`, `userSymbolJson`, `userDbStructures`, `commentPrefsForSanitizer`, `promptContextForSanitizer`
- Edit flow also passes: `userEditRequest`, `preEditScl` for edit intent injection + fingerprint checking
- Returns `VerifyRepairSemanticResult` which extends `VerifyRepairResult` with optional `llmVerifier`, `llmVerifierRaw`, and `editRevertedByRepair` fields

**Edit Intent Injection** (edit/update flow only):
- `userEditRequest` is threaded through: routes → semantic loop → deterministic loop → repair prompts
- Both repair prompts receive an `EDIT_INTENT` block with `user_request`, `do_not_revert`, `preserve_user_patch`, `priority_order`
- Semantic verifier receives `USER_EDIT_REQUEST` as context to avoid flagging intended changes
- **Edit Fingerprint**: `server/utils/editFingerprint.ts` computes diff between pre-edit and post-edit SCL
- After each repair, verifies key patterns are preserved. If >50% missing → `EDIT_REVERTED_BY_REPAIR` error triggers re-repair
- `editRevertedByRepair` boolean surfaced in API response for observability

**API Response Contract**:
- Success: `{ ok: true, sclCode, attempts_used, deterministic_report, functionalitySummary, llmVerifier? }`
- Edit success: also includes `editRevertedByRepair` boolean
- Failure: HTTP 422 with `{ ok: false, scl_current, deterministic_report, attempt, max_attempts, llmVerifier? }`
- `llmVerifier` is included when the semantic gate still has issues after all repair attempts

**Website Flow Documentation**:
- `docs/website_flow.md` - Full flow summary in markdown
- `docs/website_flow.json` - Structured JSON representation of all flows, gates, toggles, and rules
- Export: `npx tsx scripts/export-flow.ts` outputs all flow docs + prompt templates + verifier rules to `export-flow-output/`

### Functionality Summary Feature
After translation, the system generates a JSON-based "Functionality Summary" from the SCL output:
- **Prompt**: `server/prompts/functionality_summary.prompt` - Generates structured summary with 7+1 sections
- **Helper**: `server/utils/functionalitySummary.ts` - `generateFunctionalitySummary()` and `generateIncrementalSummary()`
- **Summary JSON Schema**: `overview`, `sequences`, `outputs`, `timers`, `data_blocks`, `safety_and_interlocks`, `assumptions`, `warnings` (optional), `cross_reference` (optional)
- **Cross-Reference Section**: `cross_reference` contains `reads[]`, `writes[]`, `db_accesses[]` (db + offsets_or_members), `uses_jumps`, `jump_labels[]`, `uses_indirect_addressing`, `indirect_details`, `called_blocks[]`, `tia_checklist[]`
- **Frontend Component**: `client/src/components/functionality-summary-view.tsx` - Collapsible sections with anchor chips
- **Left Panel Toggle**: After translation completes, the left panel toggles between "STL Input" and "Summary" views
- **Incremental SCL Update**: `POST /api/scl/update` accepts a natural-language change request + current SCL, returns updated SCL + updated summary
  - Prompt: `server/prompts/incremental_update_scl.prompt`
  - Summary update: `server/prompts/incremental_update_summary.prompt`
  - Uses Claude Sonnet for summaries, Claude Opus for SCL edits
  - Charges 1 credit per update, same as translation
- **Edit Input**: Chat-like input bar below the converter grid for describing small SCL changes

### Two-Source WARN/ASSUME Injection
Post-translation injection of WARN/ASSUME comments from two sources:
- **Analyzer Issues**: `issues[]` from data structure analysis with `IssueAnchor` (timer, counter, db_address, etc.)
- **Summary Assumptions/Warnings**: From `functionalitySummary.assumptions` and `functionalitySummary.warnings` with `AnchorSpec[]`
- **AnchorSpec Types**: `scl_line_contains` (exact substring), `regex`, `tag_ref`, `span` (line range)
- **Injection Utility**: `server/utils/injectWarnAssume.ts` - `injectWarnAssumeComments()` runs after verify+repair loop
- **Labeling**: Analyzer comments use `// WARN:` / `// ASSUME:` (exact text). Summary comments use `// WARN: (summary)` / `// ASSUME: (summary)`.
- **API Response**: All translation routes return both `sclCode` (raw) and `sclCodeWithWarnAssume` (injected version)
- **Frontend Toggle**: When `!` (Warn) toggle is ON, displays `sclCodeWithWarnAssume`; when OFF, displays raw `sclCode`. No re-fetch needed.
- **Constraints**: No inline trailing comments, no top-of-file headers, max 120 chars per comment, indent matches target line, deduplication

### Stripe Pricing Architecture
- **Mode**: LIVE (USD)
- **Price IDs**: Stored as secrets (`STRIPE_PRICE_STARTER`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_OVERAGE`)
- **Dynamic Pricing**: `GET /api/prices` fetches live prices from Stripe by ID and returns `unit_amount`, `currency`, `interval`
- **Subscribe Page** (`client/src/pages/subscribe.tsx`): Fetches from `/api/prices` via React Query, formats with `Intl.NumberFormat` — no hardcoded amounts
- **To update prices**: Change the price in your Stripe Dashboard. The app reads prices dynamically from Stripe. If you change Stripe Price IDs, update the corresponding secrets.
- **Webhook**: `POST /api/stripe/webhook` uses `express.raw()` for raw body parsing, verifies with `STRIPE_WEBHOOK_SECRET`
- **Checkout**: Server-side redirect via `stripe.checkout.sessions.create()`, no frontend publishable key needed

## External Dependencies

### AI/ML Services
- **Anthropic Claude API** (`@anthropic-ai/sdk`): Powers the STL to SCL code conversion. Requires `ANTHROPIC_API_KEY` environment variable.

### Database
- **PostgreSQL**: Primary database via Drizzle ORM. Requires `DATABASE_URL` environment variable for connection.

### Key NPM Packages
- **UI Framework**: Radix UI primitives, Tailwind CSS, class-variance-authority
- **Data Fetching**: TanStack React Query
- **Forms**: React Hook Form with Zod validation
- **Date Handling**: date-fns
- **Carousel**: Embla Carousel for React
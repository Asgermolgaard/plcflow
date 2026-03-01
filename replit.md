# plcflow

## Overview

plcflow is a web-based tool designed to convert Siemens STL (Statement List) PLC code to SCL (Structured Control Language). It leverages AI-powered conversion via the OpenAI API, supporting all four conversion paths from S7-300/S7-400 STL to S7-1200/S7-1500 SCL. The application provides a developer-tool-inspired interface tailored for automation engineers to migrate legacy PLC code to modern formats. Its primary purpose is to streamline the modernization of industrial control systems by automating a complex and error-prone manual conversion process.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript.
- **Routing**: Wouter.
- **State Management**: TanStack React Query for server state.
- **Styling**: Tailwind CSS with shadcn/ui component library (New York style variant).
- **Component Pattern**: Radix UI primitives.
- **Build Tool**: Vite.

### Backend
- **Runtime**: Node.js with Express.js.
- **Language**: TypeScript with ESM modules.
- **API Design**: RESTful endpoints.
- **Monorepo Structure**: Client and server colocated with shared types for end-to-end type safety.

### Data Storage
- **ORM**: Drizzle ORM with PostgreSQL dialect.
- **Current Storage**: In-memory storage with an interface for future database integration.

### AI Conversion & Verification Pipeline
- **OpenAI API Integration**: Centralized `openaiClient.ts` with exponential backoff and concurrency limiting.
- **Dynamic Prompt Architecture**: Conversion uses source/target-specific prompts loaded dynamically.
- **Comment Selection System**: User-configurable comment toggles (Section headers, Logic explanations, Warnings & assumptions, Original STL) affecting SCL output, persisted in localStorage.
- **Converter Auto-Save**: Full converter state (STL input, SCL output, selections, symbol table, summary) is persisted to localStorage.
- **DB Handling Mode**: Three-way selector ("optimized", "classic", "unchanged") for DB source conversion, persisted in localStorage.
- **Two-Stage Verify+Repair Pipeline**:
    1. **Deterministic Verify+Repair Loop**: Fast, rule-based checks and repairs for common SCL errors.
    2. **Universal LLM Semantic Verify+Repair**: Deep, LLM-powered semantic verification and minimal-patch repair, with configurable attempts.
- **Translation Context Block**: Generates a structured text block with migration context, source/target profiles, and DB handling rules, injected into all prompts.
- **Functionality Summary Feature**: Generates a JSON-based summary post-translation, including an overview, sequences, outputs, timers, data blocks, safety/interlocks, assumptions, warnings, and dependencies. Supports incremental SCL updates and summary generation based on natural language change requests.
- **Summary-Only WARN/ASSUME System**: The functionality summary is the single source of truth for warnings and assumptions. SCL `// WARN:` / `// ASSUME:` comments are rendered deterministically from summary `warnings[]` and `assumptions[]` only (using optional `comment_text` for short form). Translation prompts never produce WARN/ASSUME comments. Injection into SCL happens only when the warnings/assumptions toggle is ON. Analyzer issues feed the summary as evidence but are not independently injected.

### Stripe Integration
- **Pricing**: Dynamic fetching of live prices from Stripe by ID, with webhook for session management.

## External Dependencies

### AI/ML Services
- **OpenAI API**: Used for STL to SCL code conversion, analysis, summarization, and chat-based SCL edits. Requires `OPENAI_API_KEY`. Utilizes `gpt-5.2` for translation/repair and `gpt-5-mini` for analysis/summaries/chat.

### Database
- **PostgreSQL**: Primary database for persistent storage, managed via Drizzle ORM. Requires `DATABASE_URL`.

### Key NPM Packages
- **UI Framework**: Radix UI primitives, Tailwind CSS, class-variance-authority.
- **Data Fetching**: TanStack React Query.
- **Forms**: React Hook Form with Zod validation.
- **Payment Processing**: Stripe API for subscriptions and payments.
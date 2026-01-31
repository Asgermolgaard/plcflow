# plcflow

## Overview

plcflow is a web-based tool that converts Siemens S7-300 STL (Statement List) PLC code to S7-1500 SCL (Structured Control Language) using AI-powered conversion via the Anthropic Claude API. It provides a clean, developer-tool-inspired interface optimized for automation engineers who need to migrate legacy PLC code to modern formats.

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

### Key Design Decisions
1. **Monorepo Structure**: Client and server colocated with shared types for end-to-end type safety
2. **Path Aliases**: `@/*` for client, `@shared/*` for shared code
3. **API Request Pattern**: Centralized `apiRequest` function with error handling in `queryClient.ts`
4. **Prompt Architecture**: STL-to-SCL wizard conversion uses 5 specialized prompts in `server/prompts/`: data_structure, prompt_1, prompt_2, prompt_3, db_translator (all prefixed with `stl300_scl1500_`). PLCflow Assistant uses `plcflow_assistant.prompt`.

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
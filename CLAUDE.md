# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

UIGen is an AI-powered React component generator. Users describe a component in chat; Claude generates the code via tool calls, and it renders in a live preview — all without writing any files to disk. Generated code lives in an in-memory **virtual file system**, not on the real filesystem.

## Commands

```bash
npm run dev            # Start dev server (Next.js + Turbopack) on :3000
npm run dev:daemon     # Same, but detached, logging to logs.txt (useful for background runs)
npm run build          # Production build
npm run lint           # ESLint (next lint)
npm test               # Run all tests (Vitest)
npx vitest run <path>  # Run a single test file, e.g. npx vitest run src/lib/__tests__/file-system.test.ts
npx vitest -t "<name>" # Run tests matching a name
npm run setup          # Install deps + generate Prisma client + run migrations (first-time setup)
npm run db:reset       # Reset the SQLite database (destructive)
```

Tests use Vitest with jsdom + Testing Library. There is no separate test config beyond `vitest.config.mts`, which wires up `vite-tsconfig-paths` so the `@/` alias resolves in tests.

## Environment / provider fallback

`ANTHROPIC_API_KEY` in `.env` is **optional**. `getLanguageModel()` in [src/lib/provider.ts](src/lib/provider.ts) returns a real `anthropic("claude-haiku-4-5")` model when a valid key is set, and otherwise falls back to `MockLanguageModel` — a hand-written streaming mock that returns a canned counter/form/card component in 4 steps. This means the app runs end-to-end with no API key, and tests/dev don't require credentials. When changing generation behavior, remember both paths exist; the mock keys off keywords ("form", "card") in the user prompt.

## Architecture

### The virtual file system is the core abstraction
[src/lib/file-system.ts](src/lib/file-system.ts) defines `VirtualFileSystem`, a `Map`-backed tree of `FileNode`s. Nothing is ever written to the real disk. It exists in two places at once:

- **Server-side** ([src/app/api/chat/route.ts](src/app/api/chat/route.ts)): reconstructed per-request from serialized data, mutated by the AI's tool calls, then re-serialized and persisted.
- **Client-side** ([src/lib/contexts/file-system-context.tsx](src/lib/contexts/file-system-context.tsx)): a mirror kept in React context. As tool-call chunks stream back, `handleToolCall` replays the same mutations against the client copy so the editor and preview update live.

Both copies must stay in sync — the client `handleToolCall` switch and the server tool `execute` handlers implement the same commands. `serialize()`/`deserializeFromNodes()` is how the FS crosses the client/server boundary and the DB.

### AI generation flow
1. `ChatInterface` (via `useChat` from the Vercel AI SDK) POSTs messages + serialized files to `/api/chat`.
2. The route prepends the system prompt from [src/lib/prompts/generation.tsx](src/lib/prompts/generation.tsx), rebuilds the FS, and calls `streamText` with two tools:
   - `str_replace_editor` ([src/lib/tools/str-replace.ts](src/lib/tools/str-replace.ts)) — view/create/str_replace/insert on files.
   - `file_manager` ([src/lib/tools/file-manager.ts](src/lib/tools/file-manager.ts)) — rename/delete.
3. On finish, if a `projectId` is present and the user is authenticated, the messages and serialized FS are saved to the `Project` row.

The system prompt mandates a root `/App.jsx` default export as the entry point and the `@/` import alias for non-library imports.

### Live preview via in-browser transform
[src/lib/transform/jsx-transformer.ts](src/lib/transform/jsx-transformer.ts) compiles the virtual files with `@babel/standalone` **in the browser**, turns each into a blob URL, and assembles an ES module **import map**. React is loaded from `esm.sh`, unknown third-party imports are auto-mapped to `esm.sh`, and missing local imports get stub placeholder modules so a partially-generated app still renders. The result is injected into an iframe (`PreviewFrame`) with Tailwind via CDN and a React error boundary. This is why generated components use `.jsx` + Tailwind classes and never need a build step.

### Persistence & auth
- Prisma + SQLite ([prisma/schema.prisma](prisma/schema.prisma)). The generated client is committed to `src/generated/prisma` (custom `output` path) — import Prisma via [src/lib/prisma.ts](src/lib/prisma.ts), not `@prisma/client` directly. The database schema is defined in [prisma/schema.prisma](prisma/schema.prisma) — reference it anytime you need to understand the structure of data stored in the database.
- A `Project` stores `messages` and `data` (the serialized FS) as JSON **strings**.
- Auth is custom JWT-in-httpOnly-cookie via `jose` ([src/lib/auth.ts](src/lib/auth.ts)); passwords hashed with bcrypt. Server Actions live in [src/actions/](src/actions/).
- **Anonymous users** work without an account: their session is tracked in `sessionStorage` ([src/lib/anon-work-tracker.ts](src/lib/anon-work-tracker.ts)). On sign-in/sign-up, that in-progress work is adopted into a newly created project.

## Conventions

- Path alias `@/*` → `src/*` (see `tsconfig.json`); use it for all internal imports.
- UI is shadcn-style primitives in [src/components/ui/](src/components/ui/) (Radix + `class-variance-authority` + `cn()` from [src/lib/utils.ts](src/lib/utils.ts)), Tailwind CSS v4.
- Tests are colocated in `__tests__` folders next to the code they cover.
- Use comments sparingly. Only comment complex code.
- Don't run `npm audit fix` — dependencies are pinned to compatible versions; bumping them can break the app (see README for the rationale).

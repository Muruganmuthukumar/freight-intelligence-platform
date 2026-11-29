# Architecture Decision Records (ADR) & Learning Log

This document records the architectural, technical, and operational decisions made during the development of the Freight Intelligence Platform, including their rationale and trade-offs.

---

### Step 1: Project Initialization & Tooling
- **Decision:** Initialized Next.js App Router project with TypeScript, Tailwind CSS, and `pnpm` on drive `E:` (`E:\Portfolio-projects\freight-intelligence-platform`), using standard stable React defaults.
- **Rationale:** Skipped experimental React Compiler and Cache Components (`'use cache'`) to favor stable, well-documented patterns. As a freight intelligence platform with authenticated, dynamic multi-tenant queries, server components with Drizzle ORM inside Server Actions and Route Handlers provide predictable state and straightforward debugging without compiler-level caching edge cases.

---

### Step 2: Database Provisioning & Version Control
- **Decision:** Provisioned a serverless PostgreSQL instance on Neon in the Singapore region (AWS `ap-southeast-1`) with only Postgres database enabled; stored connection credentials in `.env.local` (Git-ignored); initialized Git repository on `main` branch adopting Conventional Commits standard (`chore:`, `feat:`, `fix:`).
- **Rationale:** 
  - Neon's Singapore region provides the lowest network latency to South India.
  - Toggled off S3 object storage, serverless functions, and realtime to avoid unnecessary cloud services and stay strictly within free-tier compute/storage limits.
  - Conventional Commits establish industry-standard Git history clarity for portfolio presentation.

---

### Step 3: Drizzle ORM & WebSocket Pool Setup
- **Decision:** Installed `drizzle-orm` and configured connection pooling via `@neondatabase/serverless` using WebSockets (`Pool` with `neonConfig.webSocketConstructor = ws`). Configured `drizzle-kit` with PostgreSQL dialect in `drizzle.config.ts`.
- **Rationale:** Standard stateless HTTP queries (`neon()`) cannot maintain transaction-scoped state. WebSockets establish persistent sessions required for `db.transaction(...)` and PostgreSQL's `SET LOCAL app.current_org_id`, which enforces multi-tenant Row-Level Security (RLS) without cross-request state leakage.

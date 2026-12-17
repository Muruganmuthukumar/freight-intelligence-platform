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

---

### Step 4: Organizations & Users Schema (Tenant Boundaries & Cascades)
- **Decision:** Declared `organizations` and `users` tables in Drizzle with UUIDv4 primary keys (`defaultRandom()`), strict PostgreSQL enums (`org_type: customer | platform`, `user_role: admin | customer`), and `timestamptz` for all timestamps. Foreign key `users.org_id` references `organizations.id` with `onDelete: "cascade"`.
- **Rationale & Concepts:**
  - **Timestamps & Timezones:** Storing as `timestamp with time zone` (`timestamptz`) ensures Postgres normalizes and stores all times internally in UTC. The physical location of the server (Vercel US/EU), the database (Neon Singapore), or the user (India IST) does not corrupt the timestamp. The frontend can cleanly convert the stored UTC time to the user's local timezone.
  - **Foreign Key Actions (Referential Integrity):**
    - `onDelete: "cascade"`: When a parent organization is deleted, all associated child rows (users, and later shipments/quotes) are automatically cleaned up, avoiding orphaned records.
    - `onUpdate: "restrict"`: Rejects changes to the parent key if children exist. With immutable UUID primary keys, updates to primary keys are virtually non-existent, making `onDelete` the primary policy of importance.
    - Reference behavior comparison:
      - `CASCADE`: Deletes/updates child rows automatically.
      - `RESTRICT`: Immediately throws an error preventing parent deletion/update if children exist.
      - `SET NULL`: Sets child foreign key to `NULL` (requires nullable column).
      - `SET DEFAULT`: Sets child foreign key to column default.
      - `NO ACTION`: Similar to `RESTRICT`, but deferred check allowed until end of transaction.

---

### Step 5: Reference & Master Data Schema (Locations, Routes, Fleet Master)
- **Decision:** Declared `locations`, `routes`, `vehicle_types`, `goods_categories`, and `vehicles` in Drizzle schema.
- **Rationale & Concepts:**
  - **Composite Unique Constraints (`uniqueIndex` across multiple columns):**
    - A single-column unique constraint ensures values in one column never repeat (e.g. `email`).
    - A **composite unique constraint** on `(origin_id, destination_id)` ensures that a *combination* of two columns is unique. Sivakasi can appear many times as an origin, and Chennai can appear many times as a destination, but the pair `(Sivakasi -> Chennai)` can only exist **once**. This prevents duplicate route definitions in the system.
  - **The Drizzle `(table) => [...]` Callback:**
    - In Drizzle, table-level constraints (composite indexes, multi-column uniqueness, foreign key sets) cannot be declared inline on a single column. The second argument to `pgTable` receives the `table` instance so you can reference multiple columns at once: `uniqueIndex("...").on(table.originId, table.destinationId)`.
  - **Why PostgreSQL `numeric` / `decimal` Returns Strings in JavaScript:**
    - JavaScript represents all numbers as 64-bit floating point numbers (IEEE 754). This causes classic precision loss (e.g., `0.1 + 0.2 === 0.30000000000000004`).
    - Postgres's `numeric` type can store numbers with virtually unlimited precision (up to 1,000 digits). To protect you from accidental rounding errors in financial/geographic calculations, database drivers return `numeric` as a **string** (`"12.5"`). You convert it to a number with `Number(...)` or `parseFloat(...)` only when you explicitly choose to do so in application code.

---

### Step 7 (Pre-Push Notes): Migrations Strategy & Enum Trade-offs
- **Schema Sync Strategy (`push` vs. `generate` + `migrate`):**
  - Use `drizzle-kit push` during **initial development and prototyping** when iterating rapidly on an empty or synthetic-seed database (computes diff and applies SQL directly).
  - Switch to `drizzle-kit generate` + `drizzle-kit migrate` once **real user data or production deployments** exist, so every schema change is tracked as an immutable, reviewable `.sql` migration file in Git.
- **PostgreSQL Enums vs. Reference Tables:**
  - Adding a new enum or appending a new value (`ALTER TYPE ... ADD VALUE`) is straightforward.
  - Renaming or removing an existing enum value in PostgreSQL is disruptive once rows use it. Therefore, stable workflow states (`shipment_status`, `user_role`) use `pgEnum`, while expandable business catalogs (`vehicle_types`, `goods_categories`) are modeled as reference tables.

---

### Planned Feature Note (Revisit in M4 / M5): Human-in-the-Loop (HITL) Approval Flow
- **Idea to Revisit:** Add a lightweight **Human-in-the-Loop (HITL) approval step** in **M4 / M5** (for example: having the AI propose a shipment draft or vehicle dispatch recommendation while requiring an explicit human click/confirmation by the Customer or Admin before committing the write to PostgreSQL, logged in `audit_logs` / `ai_query_logs`).
- **Scope Guardrail:** Deferred until **M4 / M5** so M1–M3 stay strictly on schedule. Do not implement early; bring this up once M4/M5 begins so it can be layered cleanly without bloating MVP scope.
- **Interview Value:** Demonstrates AI safety and guardrail patterns (human confirmation before state-changing AI actions) requested in Full-Stack AI / AI Application Engineer roles.

---

### Step 6: Transactional & Observability Schema (`quotes`, `shipments`, `shipment_events`, `audit_logs`, `ai_query_logs`)
- **Decision:** Completed the 12-table PostgreSQL schema with composite non-unique date indexes on `shipments(planned_pickup_date, planned_delivery_date)` for overlap availability queries, and relied on Drizzle `$inferSelect` / `$inferInsert` type inference instead of maintaining duplicate manual TypeScript interfaces.
- **Rationale:** Separating `date` (planned pickup/delivery calendar dates) from `timestamptz` (exact milestone timestamps) keeps date-overlap availability queries clean, while `audit_logs` and `ai_query_logs` establish admin accountability and LLM observability from day one.

---

### Step 7: Schema Push to Neon
- **Decision:** Pushed all 12 tables and 10 exported `pgEnum` types to Neon via `drizzle-kit push` using `pg` as the local CLI driver and public DNS (`8.8.8.8` / `1.1.1.1`) to bypass ISP DNS refusal on `.c-5.ap-southeast-1.aws.neon.tech`.
- **Rationale:** `drizzle-kit` requires `export` on every `pgEnum` to emit `CREATE TYPE` statements and uses `pg` over TCP for reliable CLI introspection, while the Next.js runtime continues using `@neondatabase/serverless` WebSocket pooling.

---

### Step 8: Deterministic Reference Data Seeding
- **Decision:** Built `src/db/seed-utils.ts` (Mulberry32 PRNG) and `src/db/seed.ts` inside a single atomic `db.transaction` with `pool.end()` cleanup, seeding 8 corridor hubs, 30 bidirectional routes, 7 vehicle types, and 6 goods categories (`isHazmat: true` for chemicals and fireworks).
- **Rationale:** Wrapping all inserts and `TRUNCATE` in one transaction ensures atomic rollback on failure, and loading `.env.local` via `tsx --env-file=.env.local` avoids ESM import hoisting issues.

---

### Step 9–10: Full Mock Dataset & Verification
- **Decision:** Seeded 21 organizations (20 customers + 1 platform), 42 users, 60 vehicles, 5,000 quotes, 3,750 non-overlapping shipments, and delay events in 500-row batches using Mulberry32 (`SEED = 20261127`) and a fixed base date (`2026-12-01`), then verified all row counts and foreign-key links in Neon SQL Editor.
- **Rationale:** Batching in 500-row chunks avoids PostgreSQL's 65,535 bind-parameter wire limit and keeps seeding fast over WebSockets; deterministic seeding ensures repeatable test and evaluation runs.

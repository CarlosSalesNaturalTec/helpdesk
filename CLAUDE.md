# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**SOLUTOS** (deployed for the client **ISETES**) — a centralized ticketing platform for support across an Instituto with multiple Unidades. The system supports 5 personas (Solicitante, Técnico, Gestor, Diretor, Administrador do Sistema) with strict data isolation between units (Unidades). `Gestor` is not IT-specific: its area of responsibility is whichever Sector ("Tipo de Ocorrência") is associated with the user — see [Data Isolation](#data-isolation-rbac--unit-and-sector-scoping).

The displayed name is configurable at build/deploy time, not hardcoded: `APP_NAME` (the product, default `SOLUTOS`) and `CLIENT_NAME` (the client, default `ISETES`) are two distinct concepts. Production publishes "SOLUTOS — ISETES". **The product name is SOLUTOS in every deploy and must not be changed**, forks included; each other client is a fork of this repository that changes only the client name — see [Branding](#branding-configurable-app-name--client-name).

**Tech Stack:** React 18 + TypeScript (frontend), Node.js 20 + TypeScript + Fastify 4 (backend), PostgreSQL 15 + Prisma 5 (ORM), Zod (shared validation), JWT + bcryptjs (auth), PDFKit (PDF generation), Recharts + html-to-image (charts & chart snapshots), TanStack React Query (data fetching), React Router v6 (routing), `@fastify/multipart` + `@google-cloud/storage` (attachments), `@sendgrid/mail` (email notifications).

**Production hosting:** Google Cloud Platform — see [Deployment](#deployment-google-cloud-platform).

### Terminology (important)

The Prisma model `Sector` is surfaced to users as **"Tipo de Ocorrência"**, not "Setor". The rename happened at the UI/copy layer only — the database model, API paths (`/api/sectors`), and code identifiers (`sectorId`, `Sector`) kept the original names. Frontend files still live under `pages/setores/`. Do not rename code identifiers when touching this area; do keep all user-facing strings as "Tipo de Ocorrência".

`ProblemType` ("Tipo de Problema") is a child of `Sector` and carries the SLA in minutes.

### Branding (configurable app name / client name)

The application's displayed identity is not hardcoded — it is composed from two independent, build/deploy-time env vars: `APP_NAME` (the product, default `SOLUTOS`) and `CLIENT_NAME` (the current client, default `ISETES`). `backend/src/lib/branding.ts` is the backend source of truth (`appName`, `clientName`, `fullName`, `brandingSlug()`); `frontend/src/config.ts` mirrors it for the frontend, reading `VITE_APP_NAME`/`VITE_CLIENT_NAME` (Vite requires the `VITE_` prefix to expose vars to client code). Both sides compose `fullName` as `` `${appName} — ${clientName}` `` (or just `appName` when `clientName` is empty), and derive a slug for downloaded filenames. The two names use different fallback operators on purpose: `appName` falls back on an empty value (`||`), while `clientName` falls back only when the variable is **absent** (`??`). An empty `CLIENT_NAME` is a deliberate, supported configuration meaning "show the product name alone" — collapsing it back to `||` would silently restore the default client name. **Onboarding a new client = fork + new deploy**: the fork changes `_CLIENT_NAME`, `_LETTERHEAD_PATH` (the PDF letterhead) and the infrastructure substitutions in `cloudbuild.yaml` (plus `.firebaserc`), never `_APP_NAME` — see "Publicar para outro cliente (fork)" in `docs/Deploy_GCP.md`. The policy is not enforced in code on purpose. The manual title comes from `SITE_NAME`, composed in the `build-docs` step with the same rule. The logo (MEL-13) is SVG in `frontend/src/assets/brand/`; `horizontal` (navbar) and `vertical` (Login) have "SOLUTOS" drawn in, so with any other `APP_NAME` the screens fall back to `mark` plus the name as text (`LOGO_TRAZ_O_NOME` in `BrandLogo.tsx`). Sources and generators: `docs/rfc-setes-2026-11/logomarca/`. There is no runtime/admin-UI branding configuration and no multi-tenancy — one deployed instance serves one client.

## Repository Structure

This is an **npm workspaces monorepo** with three packages:

```
shared/           # @helpdesk/shared — Zod schemas & TypeScript types shared front↔back
backend/          # @helpdesk/backend — Fastify REST API server
frontend/         # SPA with Vite + React + React Router
prisma/           # Database schema, migrations & seed (root level, NOT under backend/)
openspec/         # Spec-driven development: config, specs/, changes/archive/
docs/             # PRD, deploy guides, GCS bucket setup, historical docs
Dockerfile        # Multi-stage build for the backend image (Cloud Run)
cloudbuild.yaml   # Cloud Build CI/CD pipeline (build → Cloud Run → frontend/manual → Firebase Hosting)
docker-compose.yml# Local PostgreSQL 15 only
.env.example      # Documented environment variables
```

## Commands

```bash
# From repo root:
npm run dev          # Start all workspaces in parallel (backend + frontend + shared watch)
npm run build        # Build all workspaces (build shared before backend/frontend)

# Backend only:
npm run dev --workspace=backend       # tsx watch on port 3001
npm run build --workspace=backend     # tsc → backend/dist

# Frontend only:
npm run dev --workspace=frontend      # Vite dev server (default port 5173)
npm run build --workspace=frontend    # tsc -b && vite build → frontend/dist

# Shared (must be built first — backend and frontend import @helpdesk/shared):
npm run build --workspace=shared
npm run dev --workspace=shared        # tsc -w

# Database:
docker-compose up -d                  # Start PostgreSQL container (port 5432)
npx prisma migrate dev                # Apply/create migrations
npx prisma migrate deploy             # Apply migrations (production; runs on container start)
npx prisma generate                   # Regenerate the Prisma client
npx prisma db seed                    # Seed sample data
npx prisma studio                     # Visual DB browser
```

**Seed data** (`prisma/seed.ts`): two Unidades (`Unidade Central`, `Unidade Secundária`), two Sectors (`Tecnologia`, `Manutenção`) each with their own ProblemTypes, eight users, and tickets spanning the workflow statuses across both sectors. The seed deletes and recreates all tickets/history/satisfaction on every run, but upserts users and units.

**Default test users** (password `user123`, except admin `admin123`):
- `admin@helpdesk.com` (ADMIN) — global access; `passwordResetRequired: true`, so it must change its password on first login
- `solicitante@helpdesk.com` (Unidade Central), `solicitante2@helpdesk.com` (Unidade Secundária)
- `tecnico@helpdesk.com` (Unidade Central, sector Tecnologia), `tecnico2@helpdesk.com` (Unidade Secundária, sector Tecnologia), `tecnico3@helpdesk.com` (Unidade Central, sector Manutenção)
- `gestor@helpdesk.com` (GESTOR, Unidade Central, sector Tecnologia), `gestor2@helpdesk.com` (GESTOR, Unidade Central, sector Manutenção) — the two exist to exercise sector isolation between Gestores of the same Unidade

There is no seeded DIRETOR user — create one through the UI/API if you need to exercise that role.

## Architecture

### Authentication & Authorization

JWT-based auth (15-minute token expiry, `backend/src/lib/jwt.ts`) with three middleware hooks in `backend/src/middleware/auth.ts`:

1. **`authRequired`** — Validates the Bearer token and attaches `request.user` (`JwtPayload`: `id`, `nome`, `email`, `role`, `unidadeId`, `sectorId?`, `mustChangePassword`)
2. **`requirePasswordChange`** — Blocks every route except `/api/auth/change-password` when `mustChangePassword` is true, replying `403 { code: 'PASSWORD_CHANGE_REQUIRED' }`
3. **`requireRole(allowedRoles)`** — Role-gated access; returns a `preHandler` function

Login also implements brute-force protection: 5 failed attempts → 15-minute lockout (`failedLoginAttempts` / `lockedUntil` on `User`).

CORS is handled by a hand-rolled `onRequest` hook in `backend/src/index.ts` (not `@fastify/cors`), driven by `ALLOWED_ORIGIN` (defaults to `*`), and it short-circuits `OPTIONS` with 204.

### Data Isolation (RBAC + Unit and Sector Scoping)

The core security model: **Técnico, Gestor, and Diretor only see data from their own Unidade; Técnico and Gestor are further narrowed to their own Sector, Diretor is not. Admin sees everything. Solicitante sees only their own tickets.**

Enforced in two layers:
- **Backend routes** apply scoping in every query. `backend/src/lib/rbac.ts` centralizes the rule: `scopeWhere(user)` derives `{ unidadeId?, sectorId? }` from the role (SOLICITANTE → none, TECNICO/GESTOR → both, DIRETOR → unit only, ADMIN → none), and `sectorFilter(user, targetSectorId)`/`unitFilter(user, targetUnidadeId)` cover single-record checks — mirroring each other. The canonical usage is in `backend/src/routes/tickets.ts` (ticket listing, ~line 188, via `scopeWhere()`; individual-ticket routes via `unitFilter()` + `sectorFilter()`, always returning 404 rather than 403 on a scope mismatch). `backend/src/routes/dashboard.ts` and `backend/src/routes/reports.ts` apply the same rules — Admin may opt into `unidadeId`/`sectorId` query filters on both.
- **Frontend guards** (`frontend/src/components/Guards.tsx`): `ProtectedRoute` for auth + optional role check, `PasswordChangeGuard` redirects to the password-change page when required.

The `unitFilter()` helper in `backend/src/lib/rbac.ts` encapsulates the unit-scoping rule for single-record checks (Admin → always true, otherwise `user.unidadeId === targetUnidadeId`).

**Authorship exception.** Every role may open tickets for any Sector, so a Técnico/Gestor can be the *author* of a ticket outside their scope. `rbac.ts` separates the two notions: `inRoleScope(user, ticket)` is the service scope (unit + sector, never true for SOLICITANTE), `canViewTicket(user, ticket)` is `author || inRoleScope`, and `serviceAccessError(user, ticket)` returns 404 when not visible and 403 when visible only as author. Author routes (detail, history, messages, local, ABERTURA attachments, close, reopen) gate on `canViewTicket`; service routes (assign, reassign, status, admin-close, reassign-candidates, urgencia) on `serviceAccessError`. Authorship never widens listings, dashboard or reports — those keep `scopeWhere()`; the author's own tickets are reached through `GET /api/tickets?meus=true` ("Meus Chamados"), which filters by `solicitanteId` instead of scope. Admin-close is hidden in the UI for the author, who closes with evaluation like any Solicitante.

### Ticket Workflow State Machine

Defined in `backend/src/lib/workflow.ts`:

```
ABERTO → EM_ANDAMENTO → RESOLVIDO → FECHADO
               ↕                        ↓
          AGUARDANDO                 REABERTO → EM_ANDAMENTO
```

- `validateTransition(current, new)` enforces valid state changes server-side
- Auto-attribution (Técnico): ABERTO → EM_ANDAMENTO (`PATCH /:id/assign`)
- Reassignment (Gestor/Diretor/Admin): reassign to a Técnico or Gestor in the same Unidade and Sector as the ticket; Gestor may only reassign tickets from their own Sector (`PATCH /:id/reassign`)
- Closing with satisfaction (the ticket's author, any role): `PATCH /:id/close` requires a nota 1-5
- Administrative close (Gestor/Diretor/Admin): `PATCH /:id/admin-close` — bypasses the satisfaction survey
- Reopen: `PATCH /:id/reopen` requires a motivo (min 10 chars)
- Messages: `POST /:id/messages` — if the ticket is AGUARDANDO and the sender is the Solicitante, it auto-transitions back to EM_ANDAMENTO

**Real resolution time (MEL-03).** `PATCH /:id/status` → `RESOLVIDO` accepts an optional `resolvidoEm` (ISO): the time the service actually ended. Omitted = the time of the request. It must lie between the start of the *current* service period (latest `ATRIBUICAO` or `MUDANCA_STATUS` to `EM_ANDAMENTO`, else the ticket's opening; compared at minute precision; `REATRIBUICAO` does not move it) and now (+2 min clock tolerance), else 422. The rule is single-sourced in `validarHoraResolucao()` (`shared`), used by the server and by the modal, which validates before uploading proof; `backend/src/lib/resolucao.ts` finds the floor. The value goes to `Ticket.resolvidoEm` (the current resolution, cleared by `/reopen`) and to the resolution history row's `content.resolvidoEm`, beside the row's own `criadoEm` (the click time). The TMA in `reports.ts` reads `COALESCE(content.resolvidoEm, criadoEm)` of the first resolution. `backend/src/test-resolucao.ts` is the smoke script.

Every transition writes a `TicketHistory` row (`HistoryType`: ABERTURA, MENSAGEM, MUDANCA_STATUS, ATRIBUICAO, REATRIBUICAO, FECHAMENTO, REABERTURA, EDICAO) with a JSON `content` payload. `EDICAO` is the odd one out — it records a field edit outside the state machine (`{ campo, de, para, editadoPor }`), and is deliberately generic so a future editable field needs no new enum value. Today `PATCH /:id/local`, `PATCH /:id/urgencia` and the attachment routes (`campo: 'anexos'`) write it.

**Transfer (MEL-04).** `PATCH /:id/transfer` `{ unidadeId, sectorId, problemTypeId, observacao? }` moves a ticket to any active Sector of any Unidade by **changing its `unidadeId`/`sectorId`** — origin loses it and destination gains it through the ordinary scoping, with no RBAC exception. It lands `ABERTO`, no técnico, no `pendenciaMotivo`, title recomposed. This return to `ABERTO` is deliberately **not** in `ALLOWED_TRANSITIONS` (it would open it to `/status` too): the allowed starting statuses are `STATUS_TRANSFERIVEIS` in `shared` (422 for RESOLVIDO/FECHADO). `podeTransferir()` in `rbac.ts`: Gestor/Diretor/Admin in scope; Técnico only if assigned or while the ticket is in the queue (`STATUS_NA_FILA`). The write is conditional on the state read (409 if it changed). History: `REATRIBUICAO` with `{ transferencia: true, de, para, ... }` (ids **and** names), plus `MUDANCA_STATUS` to `ABERTO`, which the TMA needs to close a pending interval. `GET /:id/transfer-destinos` lists Unidade×Sector pairs with active staff, ids only, for a warning in the modal. `backend/src/test-transferencia.ts` is the smoke script.

### Ticket Urgency ("A classificar")

`Ticket.urgencia` is **nullable**: null means "A classificar" (not yet triaged). The Solicitante never chooses urgency — the backend ignores the field for that role; other roles may send it optionally at creation. `PATCH /api/tickets/:id/urgencia` classifies/corrects it: allowed for the **assigned** Técnico and for Gestor/Diretor/Admin within scope, closed at `FECHADO` (422), 404/403 split as in `serviceAccessError`, no-op (no history) when the value is unchanged, otherwise an `EDICAO` row `{ campo: 'urgencia', de, para, editadoPor }`. Labels and badge classes for display are single-sourced in `shared` (`URGENCIA_LABELS`, `urgenciaLabel()`, `urgenciaBadgeClass()`); the listing filter accepts the sentinel `A_CLASSIFICAR` (`URGENCIA_A_CLASSIFICAR`), which the backend maps to `urgencia: null`. Reports render null as "A classificar". `backend/src/test-autoria-urgencia.ts` is the smoke script for this and the authorship rules.

### Ticket Local & Derived Title

The Solicitante does not write a ticket title. `POST /api/tickets` takes the local ("Onde está
o problema?") as exactly one of `localId` (a `Local` from the registry) or `local` (free text,
2–60 chars, the "Outro" option), and the server derives `titulo` as `Tipo de Problema — Local`,
capped at the column's 100 chars. `backend/src/lib/local.ts` is the single source:
`resolverLocalDoChamado()` returns `{ localId, texto }` — a `localId` must be an **active** local
of the ticket's Unidade (else 400), and a free text that matches an active local
case-insensitively is linked to it with the registry's spelling; otherwise `localId` stays null
("não cadastrado" in the UI). `buildTicketTitulo()` composes the title, preserving the problem
type whole and truncating the local when it overflows. Never duplicate either rule.

**A transferred ticket's local stays where it is.** `Ticket.localUnidadeId` holds the Unidade of the physical place when it differs from the ticket's (null = same). Always resolve through `unidadeDoLocal()` — correction, "Outros" listing and linking use it (`COALESCE("localUnidadeId","unidadeId")` in SQL), never the ticket's `unidadeId` alone.

**Registry of Locais (MEL-08).** Model `Local` (per Unidade, `ativo` for soft-disable, never
deleted), routes in `routes/locais.ts`, page `pages/locais/`. Admin manages any Unidade
(`unidadeId`), Diretor/Gestor their whole own Unidade (not sector-scoped); another Unidade's local
is 404, other roles get 403. `Ticket.local` stays as a historical copy: renaming a local never
rewrites tickets. Creating a local, or a `PUT` that leaves it active, links the Unidade's unlinked
tickets with the same text in the same transaction (`vincularChamadosOutro()`).
Names are unique per Unidade case-insensitively through the index
`("unidadeId", lower("nome"))`, which lives **only in the migration** `*_cadastro_locais_e_cargo`
because Prisma cannot declare expression indexes (`migrate diff` ignores it — never drop it).
Compare names with `lower()` in SQL (`buscarLocalPorNome()`), not Prisma's insensitive `equals`,
which is an `ILIKE` and treats `%`/`_` as wildcards. `SeletorLocal.tsx` is the picker used both in
the creation form and in the correction. `backend/src/test-locais.ts` is the smoke script.

`PATCH /api/tickets/:id/local` corrects the local of an open ticket and **recomposes the
title** through the same functions. It resolves against the Unidade of the **local** (the ticket's, unless transferred), not the
editor's, so an Admin fixing another Unidade's ticket picks from that Unidade's registry. Who may correct: the owning Solicitante,
the **assigned** Técnico, and Gestor/Diretor/Admin within scope; the window closes at
`FECHADO`. The route deliberately splits its refusals — **404** out of scope (repo
convention), **403** in scope without the right (the non-assigned Técnico already reads the
ticket elsewhere, so hiding it here would be incoherent). It writes an `EDICAO` history row
and notifies the assigned Técnico when the correction did not come from them.

The derived title shows in the ticket-detail header, notifications and emails. The listing,
the cards and the report PDF show a **"Local"** column instead: they already carry Tipo de
Ocorrência and Tipo de Problema in their own columns, so the composed title would repeat the
problem type on the same row — the concatenation `separate-type-columns-my-tickets` removed at
the client's request. `Ticket.local` is nullable: tickets created before the field show a dash.

### Sectors & Problem Types

- `Sector` ("Tipo de Ocorrência") — Admin-only CRUD via `/api/sectors`. Has `ativo` for soft-disable.
- `ProblemType` ("Tipo de Problema") — Admin-only CRUD via `/api/problem-types`, belongs to a Sector, carries `slaMinutes`. `GET /api/problem-types?sectorId=` filters by sector.
- A `User` may have an optional `sectorId`; a `Ticket` carries both `sectorId` and `problemTypeId` (both optional) set at creation.
- `slaMinutes` is currently configuration/reporting metadata — no automated SLA breach job exists.

### User Cargo & User Listing

- `User.cargo` ("Função / Cargo", MEL-07) is optional free text. `backend/src/lib/cargo.ts` reuses the spelling already in use **in any Unidade**; `GET /api/usuarios/cargos` feeds the suggestions. On `PUT`, an absent `cargo` leaves it unchanged and an empty one clears it; self-edit cannot change it (403). Ticket detail returns `solicitante.cargo`.
- `GET /api/usuarios` (MEL-09) returns `{ itens, total, pagina, porPagina }` and takes `busca` (name, e-mail or CPF digits), `sectorId`, `cargo`, `role`, `situacao` (`ATIVO|INATIVO|BLOQUEADO`), `unidadeId` (Admin only), `pagina`, `porPagina` (≤ 100). Filters are always ANDed onto `manageableUsersWhere()` ∪ self, so none widens the scope. `backend/src/test-usuarios-busca.ts` is the smoke script.

### Ticket Attachments (Google Cloud Storage)

Any number of attachments per ticket, one row each in `TicketAttachment` (`origem` ABERTURA | CONCLUSAO, `url`, `nome`, `tipo`, `tamanho`, `enviadoPorId`, `criadoEm`; cascades with the ticket). ABERTURA = evidence from whoever opened the ticket; CONCLUSAO = proof of service (MEL-05).

- **Limits & types are single-sourced in `shared/src/schemas/anexo.ts`**: JPG, PNG, PDF, DOC, DOCX, XLS, XLSX; 5 MB per file; **10 files per request** (`ANEXO_MAX_POR_ENVIO`, a client decision). `@fastify/multipart` enforces both (`fileSize`, `files`); `lib/attachment.ts` turns its limit errors into 400s.
- **Batching.** Cloud Run rejects HTTP/1 requests above 32 MiB, and 10 × 5 MB is 50 MB. The frontend splits a user's "envio" into batches of ≤ 25 MiB (`dividirEmLotes()`); the server only ever sees requests within the per-request limits. On creation the first batch rides along with `POST /api/tickets` (atomic: a failed upload deletes the uploads and the ticket, 502); later batches go to `POST /:id/anexos` and failures are reported back, not rolled back.
- **Endpoints:** `POST /api/tickets` (repeatable `anexos` field; legacy `anexo` accepted); `POST /api/tickets/:id/anexos` with `origem` — ABERTURA only for the ticket's author while not FECHADO; CONCLUSAO for the service team (assigned Técnico, or Gestor/Diretor/Admin in scope) while EM_ANDAMENTO/AGUARDANDO/RESOLVIDO; `DELETE /api/tickets/:id/anexos/:anexoId` only by whoever uploaded that file, while not FECHADO. 404/403/422 follow the E1 convention. Additions/removals after opening write `EDICAO` `{ campo: 'anexos', origem, de, para, editadoPor }`. Resolving with proof = the UI uploads CONCLUSAO first, then calls `/status`.
- **API shape:** listing returns `anexosCount`; detail returns `anexos[]` (with `enviadoPor`). Neither returns the legacy columns.
- **Legacy columns.** `Ticket.anexoUrl/anexoNome/anexoTipo/anexoTamanho` are still in the schema, unread and unwritten: migration `*_ticket_attachment` copied them into the table, and they stay so the previous revision keeps working during a deploy. **A future migration that drops them must first re-copy leftovers (`WHERE NOT EXISTS`).**
- **Storage** (`backend/src/lib/storage.ts`) is a swappable driver: GCS when `GCS_BUCKET_NAME` is set (ADC, objects made public, URL `https://storage.googleapis.com/<bucket>/tickets/{ticketId}/{uuid}-{filename}`); a local folder when only `ANEXOS_DIR_LOCAL` is set (development only, served by `GET /dev-anexos/*`, registered only without a bucket); an in-memory driver injected with `setStorageDriver()` by `backend/src/test-anexos.ts`. With no driver, attachment requests fail with 500. See `docs/gcs-bucket-setup.md`.

### Notifications (in-app + email)

`backend/src/services/notification.ts` writes an in-app `Notification` row and fires an email through `backend/src/services/email.ts` for each event: `ASSUMIDO`, `AGUARDANDO`, `RESOLVIDO`, `FECHADO_ADMIN`, `REABERTO`, `MENSAGEM_AGUARDANDO`, `REATRIBUICAO`, plus a notice to the newly assigned `TECNICO`; and `TRANSFERENCIA` (requester and previous Técnico in-app + email; destination team through the queue alert below).

**Queue alerts (MEL-12).** Opening a ticket (`NOVO_CHAMADO`) and receiving one by transfer go through `NotificationService.avisarFila()`: active Técnicos and Gestores of the ticket's *current* Unidade + Sector, minus whoever acted, in-app + email + WhatsApp. `notifyReassignment()` also sends WhatsApp to the person assigned, unless they assigned it to themselves. The ticket's `descricao` is never sent (may mention patients). `backend/src/services/whatsapp.ts` talks to Z-API: off unless `ZAPI_INSTANCE_ID`/`ZAPI_TOKEN`/`ZAPI_CLIENT_TOKEN` are all set; checks `/status` before each batch and sends nothing while disconnected, emailing the Admins at most once per 24 h (`WhatsAppSituacao`, single row). Sends are **awaited** with timeouts, not fire-and-forget, because Cloud Run throttles CPU after the response. Never log phones or the instance URL (it carries the token). `User.avisosWhatsApp` is each person's own opt-out (`GET|PATCH /api/notifications/preferencias`, toggled in the bell). `_ZAPI_HABILITADO` in `cloudbuild.yaml` must stay `'false'` until the three secrets exist, or the deploy fails. `backend/src/test-avisos-fila.ts` is the smoke script (fake Z-API server).

All layers are **fail-soft by design** — errors are caught and logged, never propagated to the ticket operation. `EmailService.send` races SendGrid against a 3-second timeout and returns `false` on failure. When `SENDGRID_API_KEY` is unset the service runs in mock mode and logs the message instead of sending.

In-app notifications are read through `/api/notifications`, `/api/notifications/unread-count`, `PATCH /api/notifications/:id/read` and `PATCH /api/notifications/read-all`; the UI surfaces them in `frontend/src/components/NotificationBell.tsx`.

### Reports & Dashboard

- `GET /api/reports/metrics` — metric cards + distribution by `dimensao`, filtered by `periodo` (days) or a custom `dataInicio`/`dataFim` range, scoped by unit and, for Gestor, by Sector too (Admin may pass `unidadeId`/`sectorId`; Diretor may pass `sectorId`). Gestor/Diretor/Admin only.
- `GET /api/reports/causa-raiz` (MEL-10) — rankings of Locais, Solicitantes and Funções plus the Local × Tipo de Problema matrix, same scope as `/metrics`, on screen only (never in the PDF, client decision). Aggregation is pure code in `backend/src/lib/causa-raiz.ts`: a place is keyed by the **local's** Unidade (`COALESCE(localUnidadeId, unidadeId)`) + case-insensitive current name, not by `localId`, so "Outro" locals count too; people by id; função is the author's current `cargo`. Tickets left out (no local / no cargo) are reported as counts, and every matrix row sums to the local's total. `backend/src/test-causa-raiz.ts` is the smoke script, also for the letterhead.
- **Letterhead (MEL-11).** `LETTERHEAD_PATH` (absolute, or relative to `backend/src/assets/`) sets the full-page background of the PDF; layouts and margins live in `backend/src/lib/timbrado.ts`. With it, the product logo is not printed. It has **no default in code** (a fork must never print another client's), and a missing/unreadable file is logged and falls back to the default layout.
- `POST /api/reports/pdf` — the frontend renders the Recharts chart to a PNG data URL with `html-to-image` and posts it together with the **filters** (not the numbers). The backend recomputes the cards and queries the ticket list (capped at 1000 most recent, grouped Unidade → Tipo de Ocorrência) from the same scope, composes the PDF with PDFKit and streams it back as an attachment. **Chart rendering is the only client-side part.** Period and role-scope derivation is shared with `/metrics` via `resolveReportScope()` in `reports.ts` — keep it single-sourced. Diretor may narrow by `sectorId` (always within their own Unidade); Gestor is pinned to their Sector.
- `GET /api/dashboard` — status cards and a 30-day trend series, both computed with `prisma.$queryRaw` (a `generate_series` day spine left-joined against tickets). Técnico/Gestor/Diretor/Admin only.

### Backend Route Organization

Each resource domain has its own route module under `backend/src/routes/`, all registered in `backend/src/index.ts` via `fastify.register()`:

| Module | Endpoints | Role gate |
| --- | --- | --- |
| `auth.ts` | `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password` | public / authenticated |
| `tickets.ts` | `POST|GET /api/tickets`, `GET /api/tickets/niveis-urgencia`, `GET /api/tickets/:id`, `GET /api/tickets/:id/history`, `GET /api/tickets/:id/reassign-candidates`, `GET /api/tickets/:id/transfer-destinos`, `POST /api/tickets/:id/anexos`, `DELETE /api/tickets/:id/anexos/:anexoId`, `PATCH /api/tickets/:id/{assign,reassign,transfer,status,close,admin-close,reopen,local,urgencia}`, `POST /api/tickets/:id/messages` | per-endpoint (see workflow above) |
| `locais.ts` | `GET|POST /api/locais`, `GET /api/locais/outros`, `PUT /api/locais/:id` | authenticated (active locals); Admin, Diretor, Gestor (management) |
| `usuarios.ts` | `GET|POST /api/usuarios`, `GET /api/usuarios/cargos`, `PUT|DELETE /api/usuarios/:id`, `PATCH /api/usuarios/:id/{deactivate,activate}` | Admin, Diretor, Gestor |
| `unidades.ts` | `GET|POST /api/unidades`, `PUT|DELETE /api/unidades/:id` | Admin (writes) |
| `sectors.ts` | `GET|POST /api/sectors`, `PUT|DELETE /api/sectors/:id` | Admin (writes) |
| `problem-types.ts` | `GET|POST /api/problem-types`, `PUT|DELETE /api/problem-types/:id` | Admin (writes) |
| `dashboard.ts` | `GET /api/dashboard` | Técnico, Gestor, Diretor, Admin |
| `reports.ts` | `POST /api/reports/pdf`, `GET /api/reports/metrics`, `GET /api/reports/causa-raiz` | Gestor, Diretor, Admin |
| `notifications.ts` | `GET /api/notifications`, `GET /api/notifications/unread-count`, `GET|PATCH /api/notifications/preferencias`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all` | authenticated |

`GET /api/health` is defined inline in `index.ts` and is the Cloud Run health check.

Note: routes with fixed segments must be registered **before** the matching `:id` route (see `/api/tickets/niveis-urgencia`).

The `backend/src/test-*.ts` files are standalone tsx scripts for manual smoke-testing against a live database — not an automated test suite. There is no test runner configured in this repo.

### Shared Schema Layer

`shared/src/schemas/` contains Zod schemas for `auth`, `user`, `unidade`, `local`, `sector`, `problem-type` and `ticket`. Types are inferred and re-exported from `shared/src/index.ts`. Both backend and frontend import from `@helpdesk/shared`, which guarantees validation parity between client and server. Because it is consumed as built output (`dist/`), **build `shared` before the other workspaces**.

### Frontend Structure

- **API layer:** `frontend/src/api/client.ts` — Axios instance with a JWT request interceptor and a 401 response interceptor that clears the token and redirects to `/login`. Base URL from `frontend/src/config.ts` (`VITE_API_URL`, defaults to `http://localhost:3001`).
- **Auth state:** `frontend/src/context/AuthContext.tsx` — provides `user`, `login`, `logout`, `refreshUser`
- **Routing:** `frontend/src/App.tsx` — all routes with role-gated `ProtectedRoute` wrappers; `/` redirects Solicitante to `/chamados` and everyone else to `/dashboard`
- **Layout:** `frontend/src/components/Layout.tsx` — shared shell with navbar, role-based nav links, notification bell
- **Routing note:** `/abrir-chamado` is open to every role; "Meus Chamados" for non-Solicitantes is `/chamados?meus=1`.
- **Pages:** `frontend/src/pages/` — `Login`, `ChangePassword`, `Dashboard`, `Relatorios`, `Chamados`, `DetalhesChamado`, `AbrirChamado`, plus admin areas `usuarios/`, `unidades/`, `locais/`, `setores/` (Tipos de Ocorrência) and `tipos-problema/`

## Deployment (Google Cloud Platform)

Production runs entirely on GCP. `docs/Deploy_GCP.md` is the step-by-step guide; `cloudbuild.yaml` is the executable pipeline.

| Concern | GCP service |
| --- | --- |
| Backend API | **Cloud Run** (`helpdesk-backend`, region `us-central1`, port 3001, 512 MiB / 1 vCPU with `--cpu-boost`, min-instances 0, max 3, unauthenticated) |
| Database | **Cloud SQL** PostgreSQL 15 (`helpdesk-db`), attached via `--add-cloudsql-instances` |
| Frontend | **Firebase Hosting** (`helpdesk-499614.web.app`) |
| Attachments | **Cloud Storage** bucket (`_GCS_BUCKET_NAME`), public objects |
| Container images | **Artifact Registry** (`helpdesk-repo`) |
| Secrets | **Secret Manager** — `helpdesk-database-url`, `helpdesk-jwt-secret`, `helpdesk-sendgrid-api-key`, and optionally `helpdesk-zapi-{instance-id,token,client-token}` |
| CI/CD | **Cloud Build** trigger on push to `main` |
| Email | SendGrid (external SaaS) |

**Pipeline stages** (`cloudbuild.yaml`, sequential): build the Docker image → push to Artifact Registry → `gcloud run deploy` → `npm ci` + build `shared` + build `frontend` with `VITE_API_URL` → build the user manual with MkDocs into `frontend/dist/manual/` → `firebase deploy --only hosting` publishes `frontend/dist/` (app and manual together) to Firebase Hosting, authenticated via the Cloud Build service account's Application Default Credentials. Rewrites (SPA fallback to `index.html`, `/manual/**` to the manual's own 404) and cache headers (`max-age=31536000, immutable` for hashed assets, `no-cache` for HTML) are declared in `firebase.json`, not set per-object after upload.

**Container** (`Dockerfile`): multi-stage Node 20 Alpine. The build stage installs the full workspace, runs `prisma generate`, then builds `shared` and `backend`. The runtime stage copies `dist/` outputs plus root **and** nested `node_modules` (the nested copies preserve workspace symlink resolution — the `mkdir -p` before the copy exists so the `COPY` cannot fail). `openssl` is installed because Prisma needs it on Alpine. Startup command: `npx prisma migrate deploy && node backend/dist/index.js` — **migrations run automatically on every deploy**, and because `--min-instances=0` every new instance pays that cost before serving its first request. `--cpu-boost` on the deploy shortens that window; the frontend absorbs what is left of it with the QueryClient's retry-with-backoff policy.

The Cloud Run service account needs `roles/storage.objectAdmin` on the attachments bucket, otherwise uploads fail.

### Environment Variables

See `.env.example` for the full documented list. Required: `DATABASE_URL`, `JWT_SECRET`. Optional/contextual: `SENDGRID_API_KEY`, `EMAIL_FROM`, `FRONTEND_URL`, `ALLOWED_ORIGIN`, `PORT`, `HOST`, `GCS_BUCKET_NAME` (required for attachments in production), `ANEXOS_DIR_LOCAL` (dev-only local attachment storage), `VITE_API_URL` (frontend build-time), `LETTERHEAD_PATH` (PDF letterhead), `ZAPI_INSTANCE_ID`/`ZAPI_TOKEN`/`ZAPI_CLIENT_TOKEN` (WhatsApp alerts), `APP_NAME`/`CLIENT_NAME` and their frontend build-time counterparts `VITE_APP_NAME`/`VITE_CLIENT_NAME` (see [Branding](#branding-configurable-app-name--client-name)).

The email variables are wired through the `_EMAIL_FROM` and `_FRONTEND_URL` substitutions in `cloudbuild.yaml`, and both names must stay in sync with `backend/src/services/email.ts` — it reads exactly `EMAIL_FROM` and `FRONTEND_URL`, silently falling back to `helpdesk@naturaltec.com.br` and `http://localhost:5173` when they are unset.

⚠️ `EMAIL_FROM` must be a sender/domain verified in SendGrid or delivery is rejected. `FRONTEND_URL` should point at the Firebase Hosting URL in production: the email links are deep links (`/chamados/{id}`), and Firebase Hosting's SPA rewrite (`firebase.json`) resolves them directly — no load balancer needed.

## OpenSpec (Spec-Driven Development)

This project uses **OpenSpec** for planning and tracking changes. The configuration is in `openspec/config.yaml`. Base specs live in `openspec/specs/` (auth, rbac, unit-management, user-management, sector-management, ticket-creation, ticket-query, ticket-workflow, ticket-assignment, ticket-management, ticket-attachments, ticket-messaging, satisfaction, whatsapp-notifications, dashboard, ticket-transfer, reports-metrics, reports-pdf, location-management, in-app-notifications, email-notifications, core-ui, deploy-gcp, deploy-guide-powershell, project-readme). Completed changes are archived under `openspec/changes/archive/`.

OpenSpec CLI commands are available via `.claude/commands/opsx/` (slash commands) and `.claude/skills/openspec-*`. Key workflow:
- `opsx:new` — create a new change proposal
- `opsx:apply` — implement tasks from an approved change
- `opsx:archive` — archive a completed change and update base specs
- `opsx:verify` — verify implementation against specs

Rules from `openspec/config.yaml`: proposals under 500 words, always include a "Non-goals" section, tasks broken into max 4-hour chunks.

## Documentação

The user manual lives in `docs/manual/` (Markdown, built with **MkDocs** + Material theme via `mkdocs.yml` at the repo root) and is organized by persona (`perfis/`) and by feature (`funcionalidades/`, `operacao/`). **Every feature or behavior change updates `docs/manual/` in the same PR as the code change** — treat it as part of the change, not a follow-up. This is also a standing checklist item for OpenSpec changes (see `openspec/config.yaml` conventions and each change's `tasks.md`).

Publishing is **exclusively** through the `main` push trigger: the `build-docs` stage in `cloudbuild.yaml` runs `mkdocs build` straight into `frontend/dist/manual/` (same tree the Vite build produces), and the `firebase deploy --only hosting` in `deploy-frontend` publishes it alongside the app. **Never publish the manual manually from a branch** — there is no separate deploy path, and doing so would require excluding it from the next deploy, which would then discard that content on the next real deploy (`firebase deploy` fully replaces the published content each time).

Local commands:
```bash
pip install -r requirements-docs.txt
mkdocs serve          # local preview at http://localhost:8000
mkdocs build --strict # validation build, fails on broken links
```

## Key Constraints

- **Data isolation is paramount** — never expose another Unidade's data to a non-Admin user. Always filter by `unidadeId` in backend queries, and by `sectorId` as well for Técnico and Gestor.
- **Workflow state machine** must be respected — call `validateTransition()` before any status change, and record a `TicketHistory` entry.
- **Password change enforcement** — users with `passwordResetRequired: true` must change their password before accessing any other feature. `requirePasswordChange` handles it server-side; `PasswordChangeGuard` handles it client-side.
- **Consistency between enums** across the Prisma schema, the Zod enums in `shared`, and `ALLOWED_TRANSITIONS` in `workflow.ts`.
- **BigInt for ticket numbers** — `Ticket.numero` is Prisma `BigInt` (auto-increment). Always serialize with `.toString()` in API responses to avoid JSON precision loss (and because `JSON.stringify` throws on BigInt). The frontend receives `numero` as a string.
- **"Tipo de Ocorrência" in the UI, `Sector` in the code** — keep user-facing copy and code identifiers on their respective sides of that line.
- **Notifications must never break a ticket operation** — keep the catch-and-log posture in `NotificationService`/`EmailService`.
- **Migrations run on container start** — a migration that fails blocks the Cloud Run deployment. Keep them forward-compatible.

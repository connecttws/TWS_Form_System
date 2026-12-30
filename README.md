# TWS Form System ....

Multi-tenant form builder, template library, and submission management platform built with Next.js, TypeScript, Prisma, PostgreSQL, and Redis.

## Key Features

- **Multi-Tenant & White-Label Support**: Role-based portals for Super Admin (`/superman`), Agencies (`/agency`), and Customers (`/dashboard`), supporting `FULL` and `POWERED_BY_TWS` white-label modes and scoped plans (`PLATFORM_AGENCY`, `PLATFORM_DIRECT`, `AGENCY_CUSTOMER`).
- **Interactive Form Builder & Templates**: Create forms (`DRAFT`, `PUBLISHED`, `ARCHIVED`) from scratch or clone from `FormTemplate` presets using rich `FormBlock` types (`HEADING`, `PARAGRAPH`, `SHORT_TEXT`, `LONG_TEXT`, `EMAIL`, `PHONE`, `MULTIPLE_CHOICE`, `CHECKBOXES`, `DROPDOWN`, `DATE_TIME`, `RATING`, `SCALE`, `FILE_UPLOAD`, `MEDIA`, `DIVIDER`, `PAGE_BREAK`).
- **Public Form Runner**: Hosted public forms at `/f/[accountSlug]/[formSlug]` with validation, rate limiting, and multi-page flow support.
- **Submissions & CSV Export**: Structured `FormResponse` and `ResponseAnswer` storage, submissions console with Respondent Contact Details inspector, in-place deduplication with revision history, analytics views, and CSV export.
- **CRM Integration & Lead Context**: Scoped per-form CRM Bearer tokens (`/api/dashboard/forms/[id]/crm-token`), isolated submissions API (`/api/integrations/crm/submissions` with `?leadId`/`?email`/`?phone` & `?summary=true`), and automatic contact/lead-ID capture from URL params, referrers, and `postMessage` (`TWS_FORM_CONTEXT`).
- **Integrations & Audit Logging**: Per-form `FormIntegration` triggers (`WEBHOOK`, `EMAIL_NOTIFY`, `TWS_WHATSAPP_CONNECT`), `PlatformIntegration` settings (`EMAIL_SMTP_RESEND`, `FILE_STORAGE_S3`, `TWS_WHATSAPP_CONNECT`, `BILLING_GATEWAY`), and `AuditLog` tracking.

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript 5
- **Styling**: Tailwind CSS v4
- **Database & ORM**: PostgreSQL (`pg`), Prisma 7 (`@prisma/adapter-pg`)
- **Cache & Rate Limiting**: Redis (`ioredis` / Upstash REST)
- **Auth & Validation**: `jose` (JWT sessions), `bcryptjs`, `zod`

## Environment Variables

Copy `.env.example` to `.env` and configure the values for your environment:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/tws_forms?schema=tws_forms"

# Upstash Redis (REST) or optional standard REDIS_URL
UPSTASH_REDIS_REST_URL=""
UPSTASH_REDIS_REST_TOKEN=""
REDIS_URL=""

# Auth & Token Signing
JWT_SECRET="dev-super-secret-change-in-production-min-32-chars"
SESSION_COOKIE_NAME="tws_forms_session"

# Primary Platform Domains
NEXT_PUBLIC_APP_DOMAIN="localhost:3006"
PLATFORM_ROOT_DOMAIN="twsforms.com"
```

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Generate Prisma client and set up the database**:
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

3. **Start the development server** (runs on `http://localhost:3006`):
   ```bash
   npm run dev
   ```

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server on port `3006` |
| `npm run build` | Build production application |
| `npm run start` | Start production server on port `3006` |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run test suites via `tsx --test tests/*.test.ts` |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:migrate` | Run Prisma migrations (`prisma migrate dev`) |
| `npm run db:push` | Push Prisma schema to database |
| `npm run db:seed` | Seed initial database records |

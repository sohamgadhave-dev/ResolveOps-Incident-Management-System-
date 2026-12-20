# ResolveOps AI

A role-based incident management system for technical teams. ResolveOps centralizes incident reports, ownership, SLA tracking, activity history and AI-assisted troubleshooting.

**Live demonstration:** [ResolveOps AI on Render](https://resolveops-incident-management-system.onrender.com)

**Source repository:** [GitHub](https://github.com/sohamgadhave-dev/ResolveOps-Incident-Management-System-)

> **Assessment project.** Demo incidents are synthetic. Recommendations are advisory and require engineer verification. Live Gemini and Atlas verification depends on configured services.

## Problem and approach

Reports scattered across email and messaging make ownership, deadlines and previous fixes difficult to track. ResolveOps gives reporters, engineers and administrators a shared incident lifecycle with role-aware access, auditable changes, measurable service deadlines and approved historical knowledge.

## Features

- Reporter registration, secure login and role-based authorization.
- Reporter-scoped incident reports, engineer assignment and administrator priority control.
- Validated incident workflow, comments, resolution history and activity audit.
- Priority-based SLA deadlines and idempotent overdue escalation.
- Database-backed dashboards, trends and time metrics.
- Structured Gemini incident classification and investigation suggestions.
- Approved historical knowledge, Atlas Vector Search retrieval and advisory semantic duplicate checking.
- Responsive React interface with loading, error and empty states.

AI analysis fails independently of manual incident management. Provider-generated information is never stored as a verified cause or resolution.

## Roles

| Role          | Capabilities                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Reporter      | Create and view own incidents, comment, review incident AI suggestions, close resolved reports and request reopening                 |
| Engineer      | View assigned incidents, investigate, comment, resolve, search approved knowledge and view grounded guidance                         |
| Administrator | View all incidents, assign engineers, change priorities, manage accounts, approve knowledge, view analytics and filter audit history |

Authorization is enforced by the backend.

## Stack

| Area     | Technology                                                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | React, Vite, TypeScript, Tailwind CSS, shadcn-style reusable components, React Router, TanStack Query, React Hook Form, Zod, Recharts, Lucide |
| Backend  | Node.js, Express 5, TypeScript, Mongoose, MongoDB, Zod, JWT cookies, bcrypt                                                                   |
| AI       | Gemini API, text embeddings, MongoDB Atlas Vector Search                                                                                      |
| Quality  | Vitest, Supertest, React Testing Library, ESLint, Prettier                                                                                    |

## Architecture

```text
React and Vite
      │ versioned REST API, HttpOnly cookie and CSRF token
      ▼
Express routes → security and validation middleware → controllers
      │
      ▼
business services → repositories → MongoDB Atlas
      │                              └── Atlas Vector Search
      └── Gemini provider
```

Controllers handle HTTP boundaries. Services enforce lifecycle rules, access policy and business logic. Repositories isolate Mongoose operations. The provider adapter keeps language-model and embedding calls modular. Express `app.ts` is separate from the network listener in `server.ts`.

### Collections

`users`, `incidents`, `comments`, `auditLogs`, `aiAnalyses`, `knowledgeEntries` and atomic yearly `counters`.

Sensitive lifecycle updates and corresponding audit records use MongoDB transactions. Run a replica-set deployment for local workflow integration tests. The local test suite uses a unique, disposable database name.

## Incident lifecycle

```text
OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED
                                 └───────→ REOPENED → ASSIGNED or IN_PROGRESS
```

Only administrators assign or reassign engineers. A resolution requires a documented root cause or explicit unconfirmed explanation, plus a resolution summary. Reopening retains the original deadline, prior resolution records and any SLA breach history.

### SLA

| Priority      | Resolution deadline |
| ------------- | ------------------: |
| P1 — Critical |             2 hours |
| P2 — High     |             8 hours |
| P3 — Medium   |            24 hours |
| P4 — Low      |            72 hours |

Deadlines begin at incident creation. Priority changes recalculate from that original timestamp. Reassignment does not alter the deadline. A lightweight in-process job checks for breaches every minute, with an additional deadline check during resolution. It can only run while the backend process is active. On startup it processes outstanding breaches.

### Analytics definitions

- SLA compliance is eligible resolved incidents with no recorded breach and a resolution before the deadline divided by eligible resolved incidents. It is empty when there is no denominator.
- Mean time to acknowledge is first acknowledgement minus creation.
- Mean time to resolve is a valid resolution timestamp minus creation.
- Trends use UTC creation dates.
- Overdue counts unresolved incidents whose deadline has passed.

## Requirements

- Node.js 24 or later and npm.
- MongoDB replica set for transactions. MongoDB Atlas is recommended for Vector Search.
- Gemini API key for live analysis and embeddings.
- Git for source control.

Node 24 and npm versions used to validate this workspace were 24.19.0 and 11.17.0.

## Installation

Clone the configured repository, then open a terminal in its root directory.

```powershell
npm ci
npm ci --prefix backend
npm ci --prefix frontend
```

Create local environment files from the provided examples.

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Set `MONGODB_URI`, `JWT_SECRET` and `CSRF_SECRET` in `backend/.env`. Use independent random secrets of at least 32 characters. Set `GEMINI_API_KEY` only when using the provider. Set `FRONTEND_ORIGIN=http://localhost:5173` locally. The frontend example uses the backend at `http://localhost:5000/api/v1`.

Never commit a real environment file.

## Run the application

Use separate terminals from the repository root.

```powershell
npm --prefix backend run dev
npm --prefix frontend run dev
```

The backend serves `http://localhost:5000/api/v1/health`. Vite serves the frontend at `http://localhost:5173` and proxies `/api` requests to the backend when `VITE_API_BASE_URL` is blank. Alternatively set the frontend example URL to `http://localhost:5000/api/v1`. The backend CORS origin must match the browser origin.

## Deploy on Render

The root `render.yaml` defines one Render web service. It builds the React frontend and Express backend, then serves both from the same origin. In Render, choose **New → Blueprint**, connect this repository on `main`, and deploy the Blueprint. Enter the MongoDB Atlas connection string and Gemini API key in Render when prompted. Render generates the JWT and CSRF secrets. The health check is `/api/v1/health`. Keep production credentials in Render environment settings and out of Git. The build explicitly installs development dependencies because `NODE_ENV=production` is also used during Render builds.

## Demo data

The safe demo seed refuses to run in production and requires explicit opt-in. Use a dedicated development database.

```powershell
# Set ALLOW_DEMO_SEED=true, DEMO_PASSWORD, NODE_ENV=development,
# MONGODB_URI, JWT_SECRET and CSRF_SECRET in backend/.env
npm --prefix backend run seed:demo
```

The configured demo password is shared by seeded demo accounts. Use a non-production password. The seed does not delete existing records. Demo entries are labelled synthetic in their titles. Knowledge drafts remain pending and unindexed unless `SEED_INDEX_KNOWLEDGE=true` is set with a configured Gemini API key. Indexing performs external AI requests.

To create one administrator independently, set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the development environment and run `npm --prefix backend run seed:admin`. The script refuses to create another administrator if one already exists.

To reset the password for an existing administrator, set `ADMIN_EMAIL` to that administrator's exact email and `ADMIN_PASSWORD` to the new password in `backend/.env`, then run `npm --prefix backend run reset:admin-password`. This only updates an existing account with the `ADMIN` role and does not create a user.

To identify administrator email addresses in the configured database, run `npm --prefix backend run list:admins`.

## AI and vector search

Set `GEMINI_API_KEY` in the backend environment. The backend retains all provider credentials. Automated tests use no paid AI requests.

Create and wait for the Atlas indexes after configuring the same embedding model and dimensions used by the backend.

```powershell
npm --prefix backend run setup:vector-indexes
```

The script initializes the relevant collections and requests indexes named `knowledge_vector` and `incident_vector`. Atlas must support MongoDB Vector Search. Review index readiness in Atlas before using retrieval. The knowledge index filters approval, indexing state and embedding model. The incident index filters permitted reporter or engineer ownership and embedding model.

The initial embedding defaults are `gemini-embedding-001`, 768 dimensions and cosine similarity. Changes to model or dimensions require reindexing the collection. Missing vector retrieval is returned as an unavailable service for knowledge recommendations. Duplicate checking uses a labelled keyword fallback when semantic lookup is unavailable. No Atlas index or real Gemini call was configured for this workspace validation.

## API

Base path `/api/v1`. The served OpenAPI 3.1 document is [available at the API endpoint](http://localhost:5000/api/v1/openapi.json) while the backend is running. Routes cover authentication, users, incidents, comments, AI and knowledge, analytics, audit and health.

Cookie-authenticated mutations require a token from `GET /auth/csrf` in the `X-CSRF-Token` header and an allowed browser origin. Registration creates reporters only. API validation errors and conflicts use structured response bodies.

## Test and quality commands

```powershell
npm --prefix backend test
npm --prefix backend run typecheck
npm --prefix backend run build
npm --prefix frontend test
npm --prefix frontend run typecheck
npm --prefix frontend run build
npm run lint
npm run format:check
```

The unit and HTTP tests mock external AI services. Workflow integration tests require a local transaction-capable MongoDB replica set. They accept loopback MongoDB only and create and drop a uniquely named `resolveops_test_*` database.

```powershell
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017/?directConnection=true"
npm --prefix backend run test:integration
```

Keep `TEST_MONGODB_URI` pointed at a local test server. Do not point it to development or production data. Integration tests create and drop only their generated database. A live Gemini, embedding and Atlas Vector Search walkthrough remains to be performed with configured credentials.

## Project documentation

- [Requirements and permissions](docs/requirements.md)
- [Architecture](docs/architecture.md)
- [Database design](docs/database-design.md)
- [API design](docs/api-design.md)
- [Testing plan](docs/testing-plan.md)
- [Known limitations](docs/known-limitations.md)
- [Development log](docs/development-log.md)
- [Code0 experience](docs/code0-experience.md)

The live Render application is the demonstration link for this submission. No screenshots are included. Three genuine Code0 read-only reviews are recorded in [docs/code0-experience.md](docs/code0-experience.md). Their suggested manual checks and the student's independent verification are still pending.

## Known limitations

- The SLA scheduler is in-process and is not coordinated across multiple backend instances.
- Vector Search requires Atlas configuration and a compatible index. The workspace has not been checked against live Atlas.
- Gemini and vector workflows have not been verified against live paid services.
- The live Render service reported healthy in its deployment logs. Live Gemini and Atlas Vector Search behavior still requires separate verification.
- Code0 review activities are documented; the student still needs to review the records and independently run the suggested manual checks.
- GitHub public visibility should be confirmed in the repository settings before submission.

## Future work

Live provider verification, optional screenshots, broader integration coverage and verified Code0 assessment records.

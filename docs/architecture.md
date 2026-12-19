# System architecture

## Components

React and TypeScript run in Vite with Tailwind, shadcn/ui, React Router, TanStack Query, React Hook Form, Zod, Recharts and Lucide. A centralized API client sends cookie credentials and CSRF headers.

Express and TypeScript expose `/api/v1`. Routes call middleware, controllers, services, repositories and Mongoose models in that order. Services own business rules. `app.ts` exports the application for Supertest; `server.ts` handles the database connection, listener, scheduler and shutdown.

```text
React → Express middleware → Controllers → Services → Repositories → MongoDB Atlas
                                             └──→ Gemini provider
MongoDB Atlas → Vector Search
```

## Consistency

Use conditional version checks for sensitive changes. Commit lifecycle changes and corresponding audit records in MongoDB transactions. Development and tests need a transaction-capable replica set. Treat conflicts as HTTP 409. Avoid external provider calls inside transactions.

## Authentication

Hash passwords with bcrypt. Store short-lived JWTs in HttpOnly cookies with Secure in production and explicit SameSite settings. Check account activity and token version on each authenticated request. Logout invalidates the user's token version. Use signed CSRF tokens, checked in a request header for mutations including login and registration, with strict origin validation and restricted CORS. Prefer same-origin deployment.

## Lifecycle

```text
OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED
                                  └──→ REOPENED → ASSIGNED or IN_PROGRESS
```

Administrators assign active engineers. Assigned engineers start and resolve work. Reporters can close or reopen their own resolved incidents, as can administrators. Reassignment preserves active status and history. On reopening, resume with a valid assigned engineer or require assignment. Append resolution records and audit events.

## SLA

Derive due-soon from the smaller of one hour or 20% of the SLA duration. Distinguish on-track, due-soon, overdue, met and recorded breach states. Check overdue unresolved incidents every minute. Record the first breach transactionally and idempotently. Check the deadline during resolution as well. Preserve historical breaches across reopening and priority changes.

## AI and knowledge

Use a modular provider for structured analysis, embeddings and grounded generation. Validate model output with Zod. Treat incident text and retrieved content as untrusted data. Never send credentials or unnecessary personal data. Store suggestions separately from verified resolutions.

Resolve into a sanitized draft knowledge entry. Generate an embedding with retry available and require administrator approval for retrieval. Edits reset approval and require reindexing. Use the same model and dimensions for documents and queries. Initially evaluate `gemini-embedding-001` at 768 dimensions with normalization and cosine similarity. Confirm availability during integration. Filter Atlas results by approval and index status, recheck permissions, and validate returned source references. Label general guidance when relevant history is absent.

Duplicate search uses a separate incident vector index with access filters. Recheck authorization before returning results. Label keyword fallback when vector search is unavailable. Provider outages leave manual incident workflows available.

## Analytics

Count incidents by status, priority and category from scoped database records. Group trends by UTC creation date. SLA compliance is the number of eligible resolved incidents meeting their deadline divided by eligible resolved incidents. Mean time to acknowledge uses first acknowledgement minus creation; mean time to resolve uses valid resolution timestamps minus creation. Define the included resolution cycle and exclude missing timestamps when implementing metrics.

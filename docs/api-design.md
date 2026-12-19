# API design

All routes use `/api/v1`. Responses use a success flag and data or a structured error with code and message. List responses include pagination metadata. Validate inputs and return 400 for invalid data, 401 for missing authentication, 403 for forbidden actions, 404 for inaccessible records, 409 for conflicts, 429 for rate limits and 503 for unavailable required dependencies.

| Method | Path | Access |
| --- | --- | --- |
| GET | `/auth/csrf` | Public |
| POST | `/auth/register`, `/auth/login` | Public |
| POST | `/auth/logout` | Authenticated |
| GET | `/auth/me` | Authenticated |
| GET | `/users`, `/users/engineers` | Administrator |
| POST | `/users` | Administrator creates engineer |
| PATCH | `/users/:id`, `/users/:id/status` | Administrator, allowlisted fields |
| POST | `/incidents` | Reporter |
| GET | `/incidents`, `/incidents/:id` | Scoped by role |
| PATCH | `/incidents/:id` | Administrator, restricted edits |
| PATCH | `/incidents/:id/assign`, `/incidents/:id/priority` | Administrator |
| PATCH | `/incidents/:id/status` | Assigned engineer, permitted investigation transitions |
| POST | `/incidents/:id/resolve` | Assigned engineer |
| POST | `/incidents/:id/reopen`, `/incidents/:id/close` | Owning reporter or administrator |
| GET, POST | `/incidents/:id/comments` | Incident access |
| GET | `/incidents/:id/activity` | Incident access |
| POST | `/incidents/:id/ai/analyze` | Incident access |
| GET | `/incidents/:id/ai/analysis` | Incident access, scoped results |
| POST | `/incidents/:id/ai/recommendations` | Assigned engineer or administrator |
| POST | `/incidents/duplicates/check` | Scoped authenticated user |
| GET | `/knowledge-base`, `/knowledge-base/:id` | Engineer for approved entries, administrator for all |
| POST | `/knowledge-base`, `/knowledge-base/:id/reindex` | Administrator |
| PATCH | `/knowledge-base/:id` | Administrator |
| GET | `/analytics/overview`, `/analytics/incidents-by-status`, `/analytics/incidents-by-priority`, `/analytics/incidents-by-category`, `/analytics/incident-trends`, `/analytics/sla` | Administrator for system totals, scoped dashboards for others |
| GET | `/audit-logs` | Administrator |
| GET | `/health` | Public, minimal readiness information |

Incident listing supports bounded search, category, priority, status, date range, authorized engineer filter, sorting and pagination. Dedicated lifecycle endpoints enforce transitions. Public registration always creates reporters. Document public and protected routes in OpenAPI as implemented.

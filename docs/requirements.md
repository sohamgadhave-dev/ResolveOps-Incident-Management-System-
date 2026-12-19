# ResolveOps AI requirements

## Purpose

Centralize incident reporting, assignment, investigation and resolution for small IT teams. Preserve accountability and reuse approved historical knowledge through AI-assisted recommendations.

## Version 1

- Reporter registration and secure login for all roles, with backend record-level authorization.
- Incident creation, search, filtering, pagination, assignment, priority control and lifecycle history.
- SLA deadlines, scheduled escalation, comments and append-only audit events.
- Structured Gemini analysis, approved knowledge ingestion, Atlas Vector Search, grounded recommendations and advisory duplicate detection.
- Role-specific dashboards, administrative user management, knowledge review and real database analytics.
- Responsive accessible React interface, API documentation, synthetic seed data, automated tests and setup instructions.
- Three to five genuine Code0 activities with independently confirmed verification.

## Permissions

| Action                                                         | Reporter      | Engineer                               | Administrator |
| -------------------------------------------------------------- | ------------- | -------------------------------------- | ------------- |
| Public registration                                            | Reporter only | No                                     | No            |
| Create incident                                                | Yes           | No                                     | No            |
| View, comment, view activity                                   | Own           | Assigned                               | All           |
| Assign, change priority, manage users                          | No            | No                                     | Yes           |
| Start investigation, resolve                                   | No            | Assigned                               | No            |
| Close or reopen resolved incident                              | Own           | No                                     | Yes           |
| Run incident analysis                                          | Own           | Assigned                               | All           |
| Search approved knowledge, generate historical recommendations | No            | Assigned incidents for recommendations | Yes           |
| Manage knowledge and system audit                              | No            | No                                     | Yes           |
| Dashboard                                                      | Own           | Assigned                               | System-wide   |

## Business rules

Use atomic yearly incident counters and unique indexes. Initial reporter priority is provisional. Administrators control later changes. Compute deadlines from creation time using P1 2h, P2 8h, P3 24h and P4 72h. Reassignment preserves deadlines. Priority changes recalculate from creation. Reopening preserves deadlines, breaches and previous resolution records.

Require an active engineer before assignment. Require a resolution summary and documented root cause or explicit unconfirmed selection before resolution. Reporters may confirm closure or request reopening of their own resolved incidents. Log every transition and reject conflicting updates.

AI suggestions require human verification. Provider failures must leave manual workflows available. Only approved sanitized knowledge is eligible for retrieval. Duplicate results are advisory and scoped to accessible records.

## Quality and scope

Use validated inputs, secure cookie authentication, CSRF protection, rate limits, safe logs, bounded queries and explicit error handling. Test major workflows throughout development. The 72-hour deadline prioritizes reliable core workflows and real AI retrieval. Defer multi-tenancy, monitoring, webhooks, Redis, queues, real-time collaboration, advanced retrieval, tracing, Docker and advanced analytics.

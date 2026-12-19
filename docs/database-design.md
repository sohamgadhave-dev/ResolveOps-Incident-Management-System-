# Database design

All collections use UTC timestamps. References use MongoDB object IDs internally. Incident URLs use unique human-readable IDs.

| Collection       | Fields and purpose                                                                                                                                                                                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| users            | Name, normalized email, password hash, role, active flag, token version, timestamps                                                                                                                                                                                |
| incidents        | Incident ID, title, description, service, category, priority, status, reporter and engineer references, deadline, breach and escalation fields, lifecycle timestamps, root cause, resolution summary and history, AI status, duplicate embedding metadata, version |
| comments         | Incident and author references, content, creation timestamp                                                                                                                                                                                                        |
| auditLogs        | Entity type and ID, actor or system, action, safe previous and new values, timestamp, idempotency key where needed                                                                                                                                                 |
| aiAnalyses       | Incident reference, status, structured suggestions, reasoning, model, validated source references, timestamps                                                                                                                                                      |
| knowledgeEntries | Source incident, sanitized content, category, verified cause and resolution, embedding, model and dimensions, approval and indexing status, timestamps                                                                                                             |
| counters         | UTC year and atomic sequence                                                                                                                                                                                                                                       |

Use unique indexes for email and incident ID. Index incidents by reporter and creation date, assigned engineer and status, status and deadline, and priority and creation date. Index comments by incident and timestamp and audits by entity and timestamp. Add a unique breach event key for idempotency. Define separate Atlas vector indexes for knowledge and incident embeddings, with filter fields for access and approval. Verify query plans as workflows are implemented.

Preserve previous resolution records on reopening. Changes to approved knowledge invalidate approval and the old embedding. Keep audit payloads free of credentials and sensitive content.

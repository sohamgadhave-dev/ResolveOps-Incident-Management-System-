# Testing plan

Run tests with each milestone. Use Vitest for pure logic, Supertest for API integration and React Testing Library for important UI workflows. Run TypeScript, ESLint, formatting and builds where applicable. Report actual results and counts.

## Backend

Test registration, duplicate emails, password validation, login, invalid and disabled accounts, CSRF, role escalation and access restrictions. Test creation, assignment, filtering, pagination, transition validation, resolution requirements, reopening history and audit events. Test comment access and validation.

Use a controllable clock for all SLA priorities, warning windows, breach detection, repeated checks, priority changes and resolution between scheduler runs. Test metric calculations against known fixtures.

Mock AI and embeddings for valid and invalid outputs, timeouts, rate limits, failed indexing, no matches, unauthorized references and duplicate thresholds. Verify manual incident management during failures.

Use a dedicated transaction-capable test database with an explicit test-only guard before cleanup. Never clean development or production data.

## Frontend

Test login validation, protected routes, role navigation, incident creation, loading and error states, action availability and AI failures. Verify responsive layout and keyboard navigation manually.

## Manual service verification

With configured Gemini and Atlas services, generate an embedding, retrieve an approved synthetic entry and verify a grounded recommendation with valid references. Record actual results and limitations. No paid requests are required for automated tests.

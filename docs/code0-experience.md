# Code0 experience

On 2026-12-20, I used the Code0 VS Code extension for three read-only reviews in the Documents checkout. Code0 was asked to inspect the repository and suggest manual checks. It did not edit files, and no tests were run during these reviews. The findings below are Code0's review results; independent verification is pending.

## 1. Incident list filters and search

- **Prompt:** “Review the incident-list filter implementation in this repository for correctness. Do not edit files. Trace how category, priority, status, sorting, and search selections become API parameters, and give me a short manual verification checklist with any concrete bug you find.”
- **Repository clarification:** “Inspect only `C:\Users\ASUS\Documents\frigga cloud intern project`. Ignore the other similarly named checkout. Keep the review read-only.”
- **Code0 assistance:** Traced the filter state through request query parameters and described a manual checklist for independent browser/API verification. It reported the working tree clean and no edits.
- **Files reviewed:** `frontend/src/pages/incidents.tsx`, `backend/src/routes/incidents.ts`, `backend/src/repositories/incidents.ts`.
- **Outcome:** No concrete filter bug was confirmed by the review. Suggested checks: each filter independently and in combination; clearing filters; title and incident-ID searches; resetting to page 1 after a filter change; sort order; and role-scoped results.
- **Independent verification:** Not run. Awaiting the student's review and confirmation.

## 2. Incident authorization and roles

- **Prompt:** “Review the backend incident authorization and role checks in this repository. Do not edit files. Identify one concrete security or access-control risk, cite the relevant files, and give me a short manual verification checklist. Inspect only `C:\Users\ASUS\Documents\frigga cloud intern project`.”
- **Code0 assistance:** Traced authorization from middleware into incident routes/services. It reported that incident reads are role-scoped and access is checked before comments, AI analysis, and lifecycle actions. It highlighted a race scenario around assigning an Engineer while that account is being disabled as a case to verify; it did not establish that the race is exploitable.
- **Files reviewed:** `backend/src/middleware/auth.ts`, `backend/src/routes/incidents.ts`, `backend/src/services/incidents.ts`, `backend/src/repositories/incidents.ts`.
- **Outcome:** No confirmed access-control defect was reported. Suggested checks: assign an active Engineer; reject a disabled or non-Engineer account; test concurrent assignment and account disabling.
- **Independent verification:** Not run. Awaiting the student's review and confirmation.

## 3. Gemini incident analysis

- **Prompt:** “Review the Gemini-powered incident analysis path in this repository. Do not edit files or call external APIs. Trace input validation, provider configuration, response parsing, and failure handling. Report one concrete limitation, the files involved, and a short manual verification checklist. Inspect only `C:\Users\ASUS\Documents\frigga cloud intern project`.”
- **Code0 assistance:** Traced the authenticated route, incident access check, sanitized input, Gemini provider response parsing, schema validation, and failure status handling. No external service was called.
- **Files reviewed:** `backend/src/routes/ai.ts`, `backend/src/services/ai.ts`, `backend/src/integrations/ai.ts`.
- **Outcome:** Code0 found that malformed JSON and schema-invalid Gemini output share the generic `AI_UNAVAILABLE` 503 response used for provider failures. This makes a model-format problem harder to distinguish from an outage. Suggested checks: valid configured analysis; unset key; malformed JSON and schema-invalid responses from a local provider stub; and analysis access for an incident outside the caller's scope.
- **Independent verification:** Not run. Awaiting the student's review and confirmation.

## Verification status

These records document actual Code0 prompts and assistance. Do not describe Code0 suggestions as accepted fixes: no code was changed. The student must review each activity, run the listed checks, and confirm independent verification before marking the activities complete for the assessment.

# Known limitations

## Version 1 constraints

- The in-process SLA scheduler runs while the backend is available and checks missed deadlines on restart. Multi-instance coordination is outside the initial deployment assumptions.
- Vector Search requires a configured Atlas index and compatible embeddings. Keyword fallback is labeled and does not provide vector-based RAG.
- AI suggestions may be inaccurate. Engineers must verify recommendations and administrators approve sanitized knowledge entries.
- External AI availability and quotas can affect analysis. Manual incident management remains available.
- The deployment and live service verification remain pending until configured and tested.
- Gemini credentials and an Atlas Vector Search index were unavailable during validation, so live provider retrieval is unverified. Mocked provider tests passed.
- The local application browser review was refused by the browser permission gate. No visual review or screenshots were captured.
- Genuine Code0 extension activities and student-confirmed independent verification have not been recorded.
- GitHub push commands succeeded, although the repository connector returned 404 when checking public visibility.
- Integration tests passed locally with MongoDB 8.0.30 in a single-node replica set. Normal backend tests skip the two database-dependent tests unless `TEST_MONGODB_URI` is supplied.

Update this document with observed limitations as implementation proceeds.

# Known limitations

## Planned Version 1 constraints

- The in-process SLA scheduler runs while the backend is available and checks missed deadlines on restart. Multi-instance coordination is outside the initial deployment assumptions.
- Vector Search requires a configured Atlas index and compatible embeddings. Keyword fallback is labeled and does not provide vector-based RAG.
- AI suggestions may be inaccurate. Engineers must verify recommendations and administrators approve sanitized knowledge entries.
- External AI availability and quotas can affect analysis. Manual incident management remains available.
- The deployment and live service verification remain pending until configured and tested.

Update this document with observed limitations as implementation proceeds.

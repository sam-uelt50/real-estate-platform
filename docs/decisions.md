# Decisions

## Multi-tenancy model
- [x] One deployment per agency client
- [ ] Shared app with agency slug in the URL
- [ ] Shared app with subdomain per agency

Each agency receives a separate deployment and Supabase project. Agency-owned data remains scoped to its agency ID, and public property reads are additionally scoped to the project's deployment agency by RLS.

## Brand
- Agency name: (demo placeholder until real client)
- Fonts:
- Color tokens: navy, charcoal, warm white, gold

## AI service and messaging
- Use one Python service built with FastAPI, LangChain, and LangGraph; do not use n8n.
- Supabase remains the source of truth for database, auth, and storage. The lead form writes directly to Supabase without an LLM; a Supabase database webhook triggers the service and the service verifies a shared secret.
- Every service query filters by `agency_id`. Property matching is done with SQL filters; the LLM only ranks the results and writes text. Customer-provided text is untrusted, and embedded instructions are ignored.
- Save AI replies as `draft`, `approved`, or `sent`. Customer-facing messages require an agency employee's approval in the dashboard before sending. Agent Telegram alerts may be automatic.
- Pause approval workflows with a LangGraph interrupt and persist state with a Postgres checkpointer.
- Configure provider and model through environment variables: Ollama for local development, Gemini or OpenAI for cloud. Cap retries and token limits. Keep secrets out of the frontend and repository.
- n8n, WhatsApp, and Google Sheets are not in the current stack or stages; they may be added later as plain code integrations.

## Delivery stages
- Stage 5: Lead form + lead management.
- Stage 6: Python service for extract, qualify, draft, and save; Telegram agent alerts.
- Stage 7: Property matching, approval-to-send for customer-facing Telegram and email, and conversation summaries.
- Stage 8: Performance, security, accessibility, and deployment testing.
